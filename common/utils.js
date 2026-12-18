import fetch from "node-fetch";
import { AbortController } from "node-abort-controller";

// 15s for server, 30s for client
function _defaultTimeout() {
    if (typeof window === "undefined") {
        return 15000
    }

    return 30000
}

export async function fetchWithTimeout(url, options, timeout, tag) {
    const abortController = new AbortController()
    const timeoutID = setTimeout(
        () => abortController.abort(),
        timeout || _defaultTimeout()
    )

    try {
        console.debug("[fetchWithTimeout]", tag || "", "enter")

        return await fetch(url, {
            ...options,
            signal: abortController.signal
        })
    } catch (e) {
        console.error("[fetchWithTimeout]", tag || "", e)
        throw e
    } finally {
        clearTimeout(timeoutID)
        console.debug("[fetchWithTimeout]", tag || "", "exit")
    }
}

