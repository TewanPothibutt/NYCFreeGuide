// Base map tiles for every Leaflet map on the site (museums, libraries, Shape Up).
// Change the provider here only. Today: OpenStreetMap's volunteer-run servers, fine for light traffic
// (policy: https://operations.osmfoundation.org/policies/tiles/). Before heavy traffic or commercial use,
// switch to self-hosted Protomaps or a paid provider (see LAUNCH.md).
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const TILE_OPTIONS = {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};
