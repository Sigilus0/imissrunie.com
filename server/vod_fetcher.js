import { fetchWithTimeout } from "../common/utils"
import { decode } from "html-entities"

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
