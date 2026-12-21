export const STREAM_STATUS = {
    OFFLINE: 1,
    INDETERMINATE: 2,
    STARTING_SOON: 3,
    LIVE: 4,
}

export const STREAM_TYPE = {
    LIVE_STREAM: 1,
    PREMIERE: 2,
    DEAD: 3,
}

export const API_ROUTES = {
    STREAM_INFO: "/api/v2/stream_info",
    PAST_STREAM_INFO: "/api/v2/past_stream",
    RANDOM_VOD: "/api/v2/random_vod",
    VOD_PICKER_LIST: "/api/v2/vod_picker/list",
    VOD_PICKER_LOOKUP: "/api/v2/vod_picker/lookup",
    VOD_PICKER_ADD: "/api/v2/vod_picker/add"
}

export const API_EPOCH = 2
