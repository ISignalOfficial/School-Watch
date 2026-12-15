// Pencil theme (trial): chart colours from a school pencil case. Runs before the page script, so every chart uses them.
// Graphite black, blue ink, red pen, ochre and grey; maps use red and blue ink (see seq and div below).
import { COLORS } from "./core.js";
const G = "#141414", BLUE = "#1f5fbf", RED = "#c62f25", OCHRE = "#b07d00", GREY = "#8a8a8a";
Object.assign(COLORS, {
  navy: G, ink: G, chartOrange: RED, grey: GREY,
  management: { "Government": BLUE, "Government Aided": OCHRE, "Private Unaided Recognized": RED, "Others": GREY },
  medium: { "English": RED, "Hindi": BLUE, "Other Indian language": OCHRE, "Not reported": GREY },
  level: { "Primary": OCHRE, "Upper Primary": BLUE, "Secondary": RED },
  // maps: changes run red (fall) to blue (rise) through grey; shares and rates shade the same blue, light to dark
  seq: ["#dce7f7", "#a9c3ec", "#6f97dc", "#1f5fbf", "#123a78"],
  div: ["#c62f25", "#ec9a90", "#efefef", "#8fb0e3", "#1f5fbf"],
});
