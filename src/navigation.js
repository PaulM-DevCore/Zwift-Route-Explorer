/** Relative URLs allow this app to run on Pages, Cloudflare or any subdirectory. */
export const routeURL = (location, id = '') => location.pathname + location.search + (id ? '#' + id : '');
export const routeFromURL = (location, routesById) => routesById.get(location.hash.slice(1));
