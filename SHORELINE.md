# Molos route survey · #2

**Route** draws the source polylines and three fictional game piers. Palm pier sits between the original landings. Bay pier is farther east. The Beach jetty extends into the cove behind the third rock barrier. Their walkways connect to the mapped seawall and are separate from the OpenStreetMap extract. **Overhead** uses a north-up orthographic camera on the actual 3D ground and decks, with a solid water colour and the decorative skyline hidden. Both use the same scale, centre and landing markers. Board and Pier retain orbit and zoom.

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

## Schematic waterfront extension · #10

The original 198 m taxi trip and map projection are unchanged. The new eastward play area ends at scene X = 421 m. The Shore camera has Harbour, Molos, Beach, Skyline and Cathedral presets. The wider Route and Overhead maps include the curved decks, sand and rock arms. The route scale measures game distances.

The [drone flight at 0:17](https://www.youtube.com/watch?v=x7IkJNArkqs&t=17s) shows separate rock barriers offshore from the beach, beyond the park. The [overhead pass at 0:25](https://www.youtube.com/watch?v=x7IkJNArkqs&t=25s) shows the pavement, green strip, cycle path, parked cars and boulevard. The [deck at 0:36](https://www.youtube.com/watch?v=x7IkJNArkqs&t=36s) has an asymmetric timber edge with rows of globe lamps.

The eastward sequence follows [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. Reference ways include the timber edges [601746197](https://www.openstreetmap.org/way/601746197), [601747044](https://www.openstreetmap.org/way/601747044) and [510980593](https://www.openstreetmap.org/way/510980593), café locations 601746504, 601746822 and 601747184, and offshore barriers 305218667, 305218668 and 305218670.

Beyond the pickup pier the model compresses the eastward spacing to roughly a third. The lookouts, terraces, marina basin, beach, rock lines and buildings are hand-modelled approximations. Extra kiosks along the taxi route make the cafés visible during play. The promenade uses local offsets from the original mapped wall. The eastern beach overlays that wall. Its waterline, the timber fronts and the rock lines share geometry with the movement checks and route diagram.



## Old Port boundary and western promenade · #35 and #36

The [Main Pier satellite view](https://www.google.com/maps/@34.67125,33.04411,17z/data=!3m1!1e3) and [OSM way 166682381](https://www.openstreetmap.org/way/166682381) identify the harbour end. The old X = −232 m cutoff let the board circle the landing into the harbour. The new offshore limit follows the west face of the eight-metre landing at X = −198.91 m (landing centre minus four metres), from the tip to Z = 96 m. Inshore the mapped pier axis closes the harbour side and the deck collision envelope keeps the board clear of the piles. Orange floats sit 1.6 m beyond the centre limit. The marina, finger pontoons and quay are scenery. The eastern limit stays at X = 421 m.

In **Shore → Molos**, look west along the [promenade](https://www.google.com/maps/@34.6739147,33.0478973,706m/data=!3m1!1e3). The paired lamp-lined jetties lead past the triangular lookout to the mapped branches and Main Pier. The existing Bay stop forms the long arm. Its shorter neighbour is 2.2 m wide and carries no passengers. The extra jetty, lookout, turquoise paving, beacon and café terraces are schematic. Their layout uses the game's compressed distances. The original four landing coordinates and fare distances are unchanged.

| Looking west from the paired jetties | Harbour limit | Final approach from the bay |
| --- | --- | --- |
| ![Molos promenade](docs/west-promenade.png) | ![Quay and beacon](docs/west-harbour.png) | ![West pier from the board](docs/west-approach.png) |

The portrait view follows the reference with the sea on the left and the paved walk on the right. The triangular lookout sits between the paired jetties and the branching walk. The shorter jetty ends closer to shore. From board height, the striped light stands behind the landing and the line of buoys extends out to sea.

### Architectural landmarks

The cathedral sits on a stepped courtyard inland of the boulevard. Its position is illustrative. The game checks every vertex of the cathedral and Trilogy against the inland road edge, 34 metres behind the seawall.

The [HK Architecture reference](https://www.hka.studio/selected-projects/trilogy-limassol) informs the curved glass returns, sloped crowns and west sky terrace. The [J+A Philippou site layout](https://www.japhilippou.com/project/trilogy/) places a lower building behind the two main towers. The game scales this group to the compressed east coast and shows the planned ensemble.
