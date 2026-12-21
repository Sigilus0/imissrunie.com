import Head from "next/head"
import Link from "next/link"
import React, { useState } from "react"
import useSWR, { useSWRConfig } from "swr"
import { API_ROUTES } from "../common/enums"
import { CommonFooter, CommonMetadata } from "../components/page_meta"
import { LangContext, useLocalizationForRootComponentsOnly } from "../lang/dict_manager"
import styles from "../styles/VodPicker.module.css"

export async function getServerSideProps({ req, res, query }) {
    const ds = await import("../server/data_sources")
    const authorized = process.env.CRON_SECRET_KEY && query.key === process.env.CRON_SECRET_KEY
    if (!authorized) {
        return { props: { authorized: false, vods: [], channelLink: `https://www.youtube.com/channel/${process.env.WATCH_CHANNEL_ID}` } }
    }

    const coordinator = await ds.getDatabase()
    try {
        const vods = await coordinator.listVods()
        await coordinator.teardown()
        return {
            props: {
                authorized: true,
                authKey: query.key,
                vods: vods.map((v) => ({
                    videoId: v.video_link,
                    link: `https://www.youtube.com/watch?v=${v.video_link}`,
                    title: v.title,
                    thumbnail: v.thumbnail,
                    uploaded_date: v.uploaded_date,
                    members_only: !!v.members_only,
                })),
                channelLink: `https://www.youtube.com/channel/${process.env.WATCH_CHANNEL_ID}`,
            },
        }
    } catch (e) {
        console.error("[vod_picker]", e)
        await coordinator.teardown()
        return { props: { authorized: true, authKey: query.key, vods: [], channelLink: `https://www.youtube.com/channel/${process.env.WATCH_CHANNEL_ID}` } }
    }
}

function formatDateShort(date) {
    if (!date) return ""
    return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export default function VodPicker(props) {
    const lang = useLocalizationForRootComponentsOnly()
    const [url, setUrl] = useState("")
    const [preview, setPreview] = useState(null)
    const [fetching, setFetching] = useState(false)
    const [adding, setAdding] = useState(false)
    const [message, setMessage] = useState("")

    const { mutate } = useSWRConfig()
    const { data } = useSWR(
        props.authorized ? `${API_ROUTES.VOD_PICKER_LIST}?key=${encodeURIComponent(props.authKey)}` : null,
        (url) => fetch(url).then((r) => r.json()),
        {
            fallbackData: { result: { vods: props.vods || [] } },
            revalidateOnFocus: false,
            revalidateOnMount: false,
        }
    )

    const vods = data?.result?.vods ?? props.vods ?? []

    async function handleFetch() {
        console.log("[vod_picker] handleFetch", "authorized:", props.authorized, "authKey present:", !!props.authKey)
        if (!url.trim()) return
        setFetching(true)
        setPreview(null)
        setMessage("")
        try {
            const res = await fetch(`${API_ROUTES.VOD_PICKER_LOOKUP}?key=${encodeURIComponent(props.authKey)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url }),
            })
            const json = await res.json()
            console.log("[vod_picker] lookup response", "status:", res.status, "json:", json)
            if (json.error) {
                setMessage(json.error === "INVALID_URL" ? lang.VodPicker.ErrorInvalidUrl : json.error === "NOT_FOUND" ? lang.VodPicker.ErrorNotFound : json.error === "UNAUTHORIZED" ? lang.VodPicker.ErrorUnauthorized : lang.VodPicker.ErrorApi)
            } else {
                setPreview(json.result)
            }
        } catch (e) {
            console.error("[vod_picker] lookup fetch failed", e)
            setMessage(lang.VodPicker.ErrorApi)
        }
        setFetching(false)
    }

    async function handleAdd() {
        if (!preview || !preview.channelAllowed) return
        setAdding(true)
        try {
            const res = await fetch(`${API_ROUTES.VOD_PICKER_ADD}?key=${encodeURIComponent(props.authKey)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token: preview.token }),
            })
            const json = await res.json()
            if (json.error) {
                setMessage(json.error === "WRONG_CHANNEL" ? lang.VodPicker.ErrorWrongChannel : json.error === "EXPIRED" ? lang.VodPicker.TokenExpired : lang.VodPicker.ErrorApi)
            } else if (json.result?.alreadyInDb) {
                setMessage(lang.VodPicker.AlreadyInDb)
            } else if (json.result?.added) {
                setMessage(lang.VodPicker.AddedSuccess)
                setPreview(null)
                setUrl("")
                // Refresh the list from the server without losing the success message.
                mutate(`${API_ROUTES.VOD_PICKER_LIST}?key=${encodeURIComponent(props.authKey)}`)
            }
        } catch {
            setMessage(lang.VodPicker.ErrorApi)
        }
        setAdding(false)
    }

    if (!props.authorized) {
        return (
            <LangContext.Provider value={lang}>
                <div className={styles.site}>
                    <CommonMetadata />
                    <Head><title>{lang.VodPicker.PageTitle}</title></Head>
                    <div className={styles.errorBox}><p>{lang.VodPicker.ErrorUnauthorized}</p></div>
                    <p><Link href="/">{lang.Reps.BackToStreamTrackerButton}</Link></p>
                </div>
            </LangContext.Provider>
        )
    }

    return (
        <LangContext.Provider value={lang}>
            <div className={styles.site}>
                <CommonMetadata />
                <Head>
                    <title>{lang.VodPicker.PageTitle}</title>
                    <meta content={lang.VodPicker.SMMetaDescription} property="og:description" />
                </Head>

                <h1>{lang.VodPicker.PageTitle}</h1>

                <div className={styles.formBox}>
                    <label htmlFor="vod-url">{lang.VodPicker.FormCaption}</label>
                    <input
                        id="vod-url"
                        type="text"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                    />
                    <button className={styles.bigButton} onClick={handleFetch} disabled={fetching}>
                        {lang.VodPicker.FetchButton}
                    </button>
                </div>

                {message && <p>{message}</p>}

                {preview && (
                    <div className={styles.previewBox}>
                        {preview.thumbnail && <img src={preview.thumbnail} alt="Video Thumbnail" width={120} />}
                        <p><a href={`https://www.youtube.com/watch?v=${preview.videoId}`}>{preview.title}</a></p>
                        <p>{lang.VodPicker.UploadDateLabel.replace("{0}", formatDateShort(preview.uploaded_date))}</p>
                        <p className={preview.channelAllowed ? styles.good : styles.bad}>
                            {preview.channelAllowed ? `✓ ${lang.VodPicker.ChannelMatch}` : `✗ ${lang.VodPicker.ErrorWrongChannel}`}
                        </p>
                        {preview.alreadyInDb && <p>{lang.VodPicker.AlreadyInDb}</p>}
                        <button className={styles.bigButton} onClick={handleAdd} disabled={!preview.channelAllowed || preview.alreadyInDb || adding}>
                            {lang.VodPicker.ConfirmButton}
                        </button>
                        <button className={styles.bigButton} onClick={() => setPreview(null)}>
                            {lang.VodPicker.CancelButton}
                        </button>
                    </div>
                )}

                <h2>{lang.VodPicker.ListHeading}</h2>
                {vods.length === 0 ? (
                    <p>{lang.VodPicker.NoVodsText}</p>
                ) : (
                    <div className={styles.listGrid}>
                        {vods.map((vod) => (
                            <div key={vod.videoId} className={styles.listItem}>
                                {vod.thumbnail && <img src={vod.thumbnail} alt="Video Thumbnail" />}
                                <a href={vod.link}>{vod.title}</a>
                                <small>{formatDateShort(vod.uploaded_date)}</small>
                            </div>
                        ))}
                    </div>
                )}

                <p><Link href="/">{lang.Reps.BackToStreamTrackerButton}</Link></p>
                <CommonFooter channelLink={props.channelLink} />
            </div>
        </LangContext.Provider>
    )
}
