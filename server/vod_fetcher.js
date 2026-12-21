import { fetchWithTimeout } from "../common/utils"
import { decode } from "html-entities"
import crypto from "crypto"

const TOKEN_TTL_MS = 10 * 60 * 1000

export function createPreviewToken(data) {
    const secret = process.env.CRON_SECRET_KEY?.trim()
    if (!secret || !data?.videoId) {
        return null
    }
    const payload = JSON.stringify({
        videoId: data.videoId,
        title: data.title,
        thumbnail: data.thumbnail,
        uploaded_date: data.uploaded_date,
        length_seconds: data.length_seconds,
        members_only: !!data.members_only,
        channelId: data.channelId,
        issuedAt: Date.now(),
    })
    const signature = crypto.createHmac("sha256", secret).update(payload).digest("hex")
    return Buffer.from(payload).toString("base64url") + "." + signature
}

export function verifyPreviewToken(token) {
    if (!token || typeof token !== "string") {
        return { error: "INVALID_TOKEN", result: null }
    }
    const secret = process.env.CRON_SECRET_KEY?.trim()
    if (!secret) {
        return { error: "INVALID_TOKEN", result: null }
    }
    const parts = token.split(".")
    if (parts.length !== 2) {
        return { error: "INVALID_TOKEN", result: null }
    }
    let payload
    try {
        payload = Buffer.from(parts[0], "base64url").toString("utf-8")
    } catch {
        return { error: "INVALID_TOKEN", result: null }
    }
    const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex")
    if (!crypto.timingSafeEqual(Buffer.from(parts[1]), Buffer.from(expected))) {
        return { error: "INVALID_TOKEN", result: null }
    }
    let data
    try {
        data = JSON.parse(payload)
    } catch {
        return { error: "INVALID_TOKEN", result: null }
    }
    if (!data.videoId || Date.now() - data.issuedAt > TOKEN_TTL_MS) {
        return { error: "EXPIRED", result: null }
    }
    return { error: null, result: data }
}

const VIDEO_ID_PATTERN = /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/

export function extractVideoId(url) {
    if (!url || typeof url !== "string") {
        return null
    }
    const match = VIDEO_ID_PATTERN.exec(url.trim())
    return match ? match[1] : null
}

function parseDurationSeconds(duration) {
    if (!duration) {
        return 0
    }
    const match = /^P(?:([0-9]+)Y)?(?:([0-9]+)M)?(?:([0-9]+)W)?(?:([0-9]+)D)?(?:T(?:([0-9]+)H)?(?:([0-9]+)M)?(?:([0-9]+)S)?)?/.exec(duration)
    if (!match) {
        return 0
    }
    const weights = [0, 31536000, 2592000, 604800, 86400, 3600, 60, 1]
    let total = 0
    for (let i = 1; i < weights.length; ++i) {
        if (match[i] !== undefined) {
            total += weights[i] * parseInt(match[i], 10)
        }
    }
    return total
}

export function allowedChannelIds() {
    return [process.env.WATCH_CHANNEL_ID, process.env.WATCH_CHANNEL_ID_2].filter(Boolean)
}

export async function fetchVideoInfo(videoId) {
    const apiKey = process.env.YOUTUBE_API_KEY
    if (!apiKey || !videoId) {
        return { error: "Missing API key or video ID", result: null }
    }

    try {
        console.debug("[fetchVideoInfo]", "videoId:", videoId, "apiKey set:", !!apiKey)
        const res = await fetchWithTimeout(
            `https://youtube.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${encodeURIComponent(videoId)}&key=${apiKey}`,
            { headers: { Accept: "application/json" } },
            undefined,
            "VOD Picker - Fetch Video"
        )
        if (res.status !== 200) {
            console.error("[fetchVideoInfo]", "non-200 status:", res.status, "videoId:", videoId)
            try {
                const body = await res.json()
                console.error("[fetchVideoInfo]", "error body:", JSON.stringify(body))
            } catch (e) {
                console.error("[fetchVideoInfo]", "could not parse error body:", e)
            }
            return { error: `HTTP status: ${res.status}`, result: null }
        }
        const data = await res.json()
        if (!data.items || data.items.length === 0) {
            return { error: "NOT_FOUND", result: null }
        }
        const item = data.items[0]
        const snippet = item.snippet || {}
        const thumbnail = snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || null
        return {
            error: null,
            result: {
                videoId: item.id,
                title: decode(snippet.title || ""),
                thumbnail,
                uploaded_date: Date.parse(snippet.publishedAt),
                length_seconds: parseDurationSeconds(item.contentDetails?.duration),
                members_only: item.status?.privacyStatus === "unlisted",
                channelId: snippet.channelId,
            },
        }
    } catch (e) {
        console.error("[fetchVideoInfo]", e)
        return { error: e.toString(), result: null }
    }
}

export function isAllowedChannel(channelId) {
    return allowedChannelIds().includes(channelId)
}
