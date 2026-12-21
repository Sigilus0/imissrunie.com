const AllStrings = {}

// To add a new language, copypaste starting from this line...
AllStrings["en"] = {
    CommonMetadata: {
        HeaderSMTitle: "I MISS RUNIE",
        FooterText: "Not affiliated with Runie or Phase Connect - Past stream data provided by Holodex - {0}",
        FooterSourceLink: "Source",
        FooterStreamerLink: "Runie Ch. ルニ・ルーズ【Phase Connect】"
    },

    Main: {
        PageTitle: "I MISS RUNIE",
        DontMissCaption: "I Don't Miss Runie",
        ImageAlt: "Meme",
        RandomVodLink: "Do your reps",
        ErrorMessageChannelLink: "You can check Runie's channel yourself",
        ErrorOccurred: "There was a problem checking stream status. {0}!",
        Embed: {
            TextLive: "Streaming: {0}",
            TextStartingSoon: "Starting Soon: {0}",
            TextStreamQueued: "Next Stream: {0}",
        }
    },

    VideoBox: {
        StatusLive: "LIVE",
        StatusStartingSoon: "Starting Soon",
        StatusStreamQueued: "Next Stream",
        NoStreamDummyStatus: "Current Stream",
        NoStreamDummyTitle: "NOTHING UUUUUUUuuuuuu",
        MembersOnlySubtext: "(for Runatics only!)",
        ThumbnailAltText: "Video Thumbnail"
    },

    Reps: {
        PageTitle: "Do your reps!",
        SMMetaDescription: "Get a random Runie VOD to watch!",
        VodInfoUploadDate: "Streamed or uploaded on {0}",
        PageCaption: "Watch this one!",
        RerollButton: "Reroll",
        BackToStreamTrackerButton: "Back to stream tracker",
        ErrorDescription: "A problem occurred while getting a random video: {0}",

        ErrorCodes: {
            NO_VIDEO_FOUND: "No video found."
        },
    },

    VodPicker: {
        PageTitle: "VOD Picker",
        SMMetaDescription: "Add a VOD to the database.",
        FormCaption: "Paste a YouTube URL",
        FetchButton: "Fetch",
        ConfirmButton: "Confirm & Add",
        CancelButton: "Cancel",
        ListHeading: "Existing VODs",
        NoVodsText: "No VODs found.",
        ChannelMatch: "Channel match",
        AlreadyInDb: "Already in database",
        AddedSuccess: "Added to database.",
        ErrorInvalidUrl: "That URL does not contain a valid YouTube video ID.",
        ErrorNotFound: "Video not found on YouTube.",
        ErrorWrongChannel: "This video is not from an allowed channel.",
        ErrorApi: "YouTube API error. Please try again.",
        ErrorUnauthorized: "Not authorized.",
        TokenExpired: "Preview expired. Please fetch again.",
        UploadDateLabel: "Uploaded on {0}"
    },

    Countdowns: {
        VideoBox: {
            immediate: "(Now!)",
            forFuture: "(in %@)",
            forPast: "(%@ ago)",
            days: "%@d",
            hours: "%@h",
            minutes: "%@m",
            seconds: "%@s",
            separator: " ",
        },
        PastStream: {
            immediate: "",
            forFuture: "",
            forPast: `%@ without Runie`,
            days: (days) => (days > 1 ? `${days} days` : `${days} day`),
            hours: (hours) => (hours > 1 ? `${hours} hours` : `${hours} hour`),
            minutes: (minutes) => (minutes > 1 ? `${minutes} minutes` : `${minutes} minute`),
            seconds: (seconds) => (seconds > 1 ? `${seconds} seconds` : `${seconds} second`),
            separator: ", "
        }
    },
    FormatDateShort: (date) => date.toLocaleDateString("en-US", {month: "short", day: "numeric", year: "numeric"})
}
// ...down to this line.

export default AllStrings