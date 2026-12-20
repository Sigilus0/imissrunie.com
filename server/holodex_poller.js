
import { STREAM_STATUS, STREAM_TYPE } from "../common/enums"

import { fetchWithTimeout } from "../common/utils"

function createPollRoute(channelID) {
    return `https://holodex.net/api/v2/live?type=stream&sort=start_scheduled&limit=50&order=desc&channel_id=${channelID}`
}

function createThumbURL(videoID) {
    return `https://i.ytimg.com/vi/${videoID}/mqdefault.jpg`
}

function createWatchURL(videoID) {
    return `https://www.youtube.com/watch?v=${videoID}`
}

function offlineResult(error = null) {
    return {
        error,
        result: {
            live: STREAM_STATUS.OFFLINE,
            title: null,
            videoLink: null,
            streamStartTime: null,
            thumbnail: null,
            isMembersOnly: false,
            streamType: STREAM_TYPE.LIVE_STREAM
        }
    }
}

export async function pollHolodexLivestreamStatus(channelID = process.env.WATCH_CHANNEL_ID) {
    if (!channelID) {
        return offlineResult("No channel ID configured")
    }

    let res

    try {
        res = await fetchWithTimeout(
            createPollRoute(channelID),
            {
                headers: {
                    "X-APIKEY": process.env.HOLODEX_API_KEY
                }
            },
            5000,
            "Get Holodex Livestream Info"
        )
    } catch (e) {
        console.error("[Holodex] Request failed:", e)
        return offlineResult(e.toString())
    }

    if (!res.ok) {
        console.error("[Holodex] HTTP error:", res.status)
        return offlineResult(`HTTP status: ${res.status}`)
    }

    let streams

    try {
        streams = await res.json()
    } catch (e) {
        console.error("[Holodex] Failed to parse response:", e)
        return offlineResult(e.toString())
    }

    if (!Array.isArray(streams)) {
        console.error("[Holodex] Invalid response:", streams)
        return offlineResult("Invalid Holodex response")
    }

    if (streams.length === 0) {
        return offlineResult()
    }

    const nowMS = Date.now()

    let minStream = null
    let minWait = 0

    for (const stream of streams) {
        if (stream.status === "live") {
            minStream = stream
            break
        }

        const expectedStartTime = new Date(stream.start_scheduled).getTime()
        const waitTimeLeftMS = expectedStartTime - nowMS

        if (minStream !== null) {
            if (waitTimeLeftMS < minWait) {
                minStream = stream
                minWait = waitTimeLeftMS
            }
        } else {
            minStream = stream
            minWait = waitTimeLeftMS
        }
    }

    if (minStream === null) {
        return offlineResult()
    }

    let computedStatus = STREAM_STATUS.INDETERMINATE

    if (minStream.status === "live") {
        computedStatus = STREAM_STATUS.LIVE
    } else {
        const expectedStartTime = new Date(minStream.start_scheduled).getTime()
        const waitTimeLeftMS = expectedStartTime - nowMS

        if (waitTimeLeftMS > (1800 * 1000)) {
            computedStatus = STREAM_STATUS.OFFLINE
        } else {
            computedStatus = STREAM_STATUS.STARTING_SOON
        }
    }

    return {
        error: null,
        result: {
            live: computedStatus,
            title: minStream.title,
            videoLink: createWatchURL(minStream.id),
            streamStartTime: new Date(minStream.start_scheduled),
            thumbnail: createThumbURL(minStream.id),
            isMembersOnly: false,
            streamType: STREAM_TYPE.LIVE_STREAM
        }
    }
}
