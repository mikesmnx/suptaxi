# Molos route survey · #2

**Route** draws the source polylines. **Overhead** uses a north-up orthographic camera on the actual 3D ground and decks, with a solid water colour and the decorative skyline hidden. Both use the same scale, centre and landing markers. Board and Pier retain orbit and zoom.

![Overhead 3D geometry](docs/overhead.png)
![Source route](docs/molos-route.png)

## Source and coordinates

[OpenStreetMap extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=33.040,34.670,33.055,34.6765) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
The coordinate extract in `src/molos.json` is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keys are way IDs. Each array preserves source node order as longitude and latitude in decimal degrees, with tags and metadata omitted.

One scene unit equals one metre. The origin is 33.0441084° E, 34.6712514° N at the seawall. X runs east, Y up, Z south. The local projection uses 91,650 metres per degree of longitude and 110,938 per degree of latitude. These rounded factors are for the short Molos reach only.

The renderer rotates the map by atan2(0.724, 0.69) in the XZ plane and translates the eastern landing to (1, −11) relative to the board. This preserves distances. The mesh follows every coastline segment, with vertical seawall faces and a triangulated inland cap. Deck shadows use the same centre lines as the geometry.

## Comparison with the source

The desktop and portrait Route captures follow the [harbour bend](https://www.openstreetmap.org/way/777175036), [short connector](https://www.openstreetmap.org/way/241899540) and [northeast seawall](https://www.openstreetmap.org/way/1002804206). Shared endpoints are drawn once. The western spur extends southeast, while the eastern walkway has a loop and cross connection.

- West pier uses the final vertex of [166682381](https://www.openstreetmap.org/way/166682381).
- East landing uses the final vertex of [510980601](https://www.openstreetmap.org/way/510980601) among the wooden footbridges 510980600 through 510980605.

The markers are proposed gameplay locations. The dotted line measures their straight-line separation (about 198 m). Pier widths are schematic. The inland polygon closes outside the view. The extract excludes the marina interior, buildings, and small shoreline details. The three-metre deck width, 1.1 m seawall elevation, rails, vegetation and building positions are illustrative. The promenade follows the main seawall. See the [waterfront comparison](docs/waterfront.md) for the suggested platform dimensions and the skyline treatment.

In the 960 × 540 comparison the bend falls at about (303, 333), the west tip at (413, 368) and the east tip at (529, 200) in both views. The solid decks follow the centre lines, including the eastern loop. The plan’s white shoreline stroke is a graphic outline. The browser test samples each side of the seawall and points inside both decks to catch alignment regressions.
