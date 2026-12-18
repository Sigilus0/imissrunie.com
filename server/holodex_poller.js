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

export async function pollHolodexLivestreamStatus() {
    let res

    // Fetch livestream information from Holodex
    try {
        res = await fetchWithTimeout(
            createPollRoute(process.env.WATCH_CHANNEL_ID),
            {
                headers: {
                    "X-APIKEY": process.env.HOLODEX_API_KEY
                }
            },
            15000,
            "Get Holodex Livestream Info"
        )
    } catch (e) {
        console.error("[Holodex] Request failed:", e)

        return {
            error: e.toString(),
            result: null
        }
    }

    // Check HTTP response
    if (res.status !== 200) {
        return {
            error: `HTTP status: ${res.status}`,
            result: null
        }
    }

    // Parse response safely
    let streams

    try {
        streams = await res.json()
    } catch (e) {
        console.error("[Holodex] Failed to parse response:", e)

        return {
            error: e.toString(),
            result: null
        }
    }

    if (!Array.isArray(streams)) {
        return {
            error: "Invalid Holodex response",
            result: null
        }
    }

    // No upcoming or live streams
    if (!streams.length) {
        return {
            error: null,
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

    const nowMS = new Date().getTime()

    let minStream = null
    let minWait = 0

    for (const i in streams) {
        const stream = streams[i]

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

    // No valid stream found
    if (minStream === null) {
        return {
            error: null,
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
