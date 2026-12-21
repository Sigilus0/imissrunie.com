import { getDatabase } from "../../../../server/data_sources"
import { extractVideoId, fetchVideoInfo, isAllowedChannel } from "../../../../server/vod_fetcher"

function isAuthorized(req) {
    const envKey = process.env.CRON_SECRET_KEY?.trim()
    const queryKey = typeof req.query.key === "string" ? req.query.key.trim() : req.query.key
    return !!envKey && queryKey === envKey
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: true, result: null })
    }
    if (!isAuthorized(req)) {
        return res.status(403).json({ error: "UNAUTHORIZED", result: null })
    }

    const videoId = extractVideoId(req.body?.url || req.query.url) || req.body?.videoId
    if (!videoId) {
        return res.status(400).json({ error: "INVALID_URL", result: null })
    }

    // Re-fetch server-side so the client cannot spoof title/thumbnail/date.
    const { result, error } = await fetchVideoInfo(videoId)
    console.debug("[vod_picker/add]", "videoId:", videoId, "error:", error)
    if (error === "NOT_FOUND") {
        return res.status(404).json({ error: "NOT_FOUND", result: null })
    }
    if (error) {
        console.error("[vod_picker/add]", "fetchVideoInfo failed:", error)
        return res.status(502).json({ error: "API_ERROR", result: null })
    }
    if (!isAllowedChannel(result.channelId)) {
        return res.status(403).json({ error: "WRONG_CHANNEL", result: null })
    }

    const coordinator = await getDatabase()
    try {
        const existing = await coordinator.getVodById(videoId)
        if (existing) {
            await coordinator.teardown()
            return res.status(200).json({ error: false, result: { alreadyInDb: true } })
        }
        const inserted = await coordinator.insertVod({
            video_link: result.videoId,
            title: result.title,
            thumbnail: result.thumbnail,
            uploaded_date: result.uploaded_date,
            length_seconds: result.length_seconds,
            members_only: result.members_only,
        })
        await coordinator.teardown()
        if (!inserted) {
            return res.status(500).json({ error: true, result: null })
        }
        return res.status(200).json({
            error: false,
            result: {
                added: true,
                videoId: result.videoId,
                title: result.title,
                thumbnail: result.thumbnail,
                uploaded_date: result.uploaded_date,
            },
        })
    } catch (e) {
        console.error("[vod_picker/add]", e)
        await coordinator.teardown()
        return res.status(500).json({ error: true, result: null })
    }
}
