/**
 * Loads the site content.
 *
 * All copy lives in assets/data/content.json — this is the only place that
 * reads it, so swapping the source (a CMS, a different locale file, …) is a
 * one-line change here.
 */

const CONTENT_URL = 'assets/data/content.json';

/**
 * @param {string} [url]
 * @returns {Promise<Object>} Parsed content object.
 * @throws {Error} When the file is missing, blocked, or invalid JSON.
 */
export async function loadContent(url = CONTENT_URL) {
    const response = await fetch(url, { cache: 'no-cache' });

    if (!response.ok) {
        throw new Error(`Could not load ${url} (HTTP ${response.status})`);
    }

    return response.json();
}
