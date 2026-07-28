/**
 * Tiny DOM helpers.
 *
 * Everything is built with createElement + textContent rather than innerHTML,
 * so any text coming from content.json is inserted safely (no HTML injection).
 */

/**
 * Create an element.
 *
 * @param {string} tag                       Tag name, e.g. 'div'.
 * @param {Object} [attrs]                   Attributes. `class`, `text`, `html`
 *                                           and `dataset` get special handling;
 *                                           anything else is set as an attribute.
 * @param {Array<Node|string>} [children]    Child nodes or strings.
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);

    for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === false) continue;

        if (key === 'class') {
            node.className = value;
        } else if (key === 'text') {
            node.textContent = value;
        } else if (key === 'dataset') {
            Object.assign(node.dataset, value);
        } else if (key.startsWith('on') && typeof value === 'function') {
            node.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (value === true) {
            node.setAttribute(key, '');
        } else {
            node.setAttribute(key, value);
        }
    }

    for (const child of [].concat(children)) {
        if (child === null || child === undefined || child === false) continue;
        node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }

    return node;
}

/**
 * Font Awesome icon element.
 *
 * @param {string} classes Icon classes, e.g. 'fas fa-code'.
 * @returns {HTMLElement|null}
 */
export function icon(classes) {
    if (!classes) return null;
    return el('i', { class: classes, 'aria-hidden': 'true' });
}

/** Replace all children of `parent` with `nodes`. */
export function mount(parent, nodes) {
    if (!parent) return;
    parent.replaceChildren(...[].concat(nodes).filter(Boolean));
}

/** Fill a `{placeholder}` template from an object of values. */
export function template(str, values = {}) {
    return String(str ?? '').replace(/\{(\w+)\}/g, (match, key) =>
        Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    );
}

/** True when the visitor asked the OS to reduce motion. */
export function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const $ = (selector, scope = document) => scope.querySelector(selector);
export const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
