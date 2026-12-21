import { getDatabase } from "../../../../server/data_sources"

function isAuthorized(req) {
    const envKey = process.env.CRON_SECRET_KEY?.trim()
    const queryKey = typeof req.query.key === "string" ? req.query.key.trim() : req.query.key
    return !!envKey && queryKey === envKey
}

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return res.status(405).json({ error: true, result: null })
    }
    if (!isAuthorized(req)) {
        return res.status(403).json({ error: "UNAUTHORIZED", result: null })
    }

    const coordinator = await getDatabase()
    try {
        const vods = await coordinator.listVods()
        await coordinator.teardown()
        return res.status(200).json({
            error: false,
            result: {
                vods: vods.map((v) => ({
                    videoId: v.video_link,
                    link: `https://www.youtube.com/watch?v=${v.video_link}`,
                    title: v.title,
                    thumbnail: v.thumbnail,
                    uploaded_date: v.uploaded_date,
                    members_only: !!v.members_only,
                })),
            },
        })
    } catch (e) {
        console.error("[vod_picker/list]", e)
        await coordinator.teardown()
        return res.status(500).json({ error: true, result: null })
    }
}
