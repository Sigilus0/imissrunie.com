function _defaultTimeout() {
    if (typeof window === "undefined") {
        return 5000
    }

    return 30000
}

export async function fetchWithTimeout(url, options, timeout, tag) {
    const abortController = new AbortController()
    const timeoutMS = timeout || _defaultTimeout()
    const startedAt = Date.now()
    let timedOut = false

    const timeoutID = setTimeout(() => {
        timedOut = true
        console.warn(
            "[fetchWithTimeout]",
            tag || "",
            `timed out after ${timeoutMS}ms`
        )
        abortController.abort()
    }, timeoutMS)

    try {
        console.debug(
            "[fetchWithTimeout]",
            tag || "",
            "enter",
            url
        )

        return await globalThis.fetch(url, {
            ...options,
            signal: abortController.signal
        })
    } catch (e) {
        const elapsed = Date.now() - startedAt

        console.error(
            "[fetchWithTimeout]",
            tag || "",
            timedOut ? "TIMEOUT" : "REQUEST ERROR",
            `after ${elapsed}ms`,
            e
        )

        throw e
    } finally {
        clearTimeout(timeoutID)

        console.debug(
            "[fetchWithTimeout]",
            tag || "",
            "exit",
            `after ${Date.now() - startedAt}ms`
        )
    }
}
