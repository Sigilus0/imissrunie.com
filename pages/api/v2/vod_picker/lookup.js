import { getDatabase } from "../../../../server/data_sources"
import { extractVideoId, fetchVideoInfo, isAllowedChannel } from "../../../../server/vod_fetcher"

function isAuthorized(req) {
    const envKey = process.env.CRON_SECRET_KEY?.trim()
    const queryKey = typeof req.query.key === "string" ? req.query.key.trim() : req.query.key
    console.log("[vod_picker/lookup] auth check", "envKey length:", envKey?.length, "queryKey length:", queryKey?.length, "match:", envKey === queryKey, "envKey:", envKey, "queryKey:", queryKey)
    return !!envKey && queryKey === envKey
}

export default async function handler(req, res) {
    console.log("[vod_picker/lookup] entry", "method:", req.method, "key present:", !!req.query.key, "body:", JSON.stringify(req.body || {}))
    if (req.method !== "POST") {
        return res.status(405).json({ error: true, result: null })
    }
    if (!isAuthorized(req)) {
        return res.status(403).json({ error: "UNAUTHORIZED", result: null })
    }

    const url = req.body?.url || req.query.url
    const videoId = extractVideoId(url)
    if (!videoId) {
        return res.status(400).json({ error: "INVALID_URL", result: null })
    }

    const { result, error } = await fetchVideoInfo(videoId)
    console.debug("[vod_picker/lookup]", "videoId:", videoId, "error:", error)
    if (error === "NOT_FOUND") {
        return res.status(404).json({ error: "NOT_FOUND", result: null })
    }
    if (error) {
        console.error("[vod_picker/lookup]", "fetchVideoInfo failed:", error)
        return res.status(502).json({ error: "API_ERROR", result: null })
    }

    const coordinator = await getDatabase()
    try {
        const existing = await coordinator.getVodById(videoId)
        await coordinator.teardown()
        return res.status(200).json({
            error: false,
            result: {
                videoId,
                title: result.title,
                thumbnail: result.thumbnail,
                uploaded_date: result.uploaded_date,
                length_seconds: result.length_seconds,
                members_only: result.members_only,
                channelId: result.channelId,
                channelAllowed: isAllowedChannel(result.channelId),
                alreadyInDb: !!existing,
            },
        })
    } catch (e) {
        console.error("[vod_picker/lookup]", e)
        await coordinator.teardown()
        return res.status(500).json({ error: true, result: null })
    }
}
