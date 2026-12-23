/** Shape of Hollowfang Mine. Shared by the offline mesher and the game, so it must not import three.js. */
export const LAYOUT = `
##############################################
##############################################
####################...........###############
##################....T.....C....#############
#################......................#######
#################..C.......B..........C..#####
################..........................####
################...T....................T.####
################..........................####
#################.......C..........C.....#####
###################.....................######
#####################......T.......##########
#########################.......#############
##########################.....##############
##########################..T..##############
##########################.....##############
##########...#############.....##############
########.......####......C.....C..###########
#######....C.....##.......................####
######...........##.T...................C.####
######..T....C.......................T....####
######....................................####
#######...........##......C.......C......#####
#########.......####.....................#####
###########...#######....#########...#########
###########...######################.#########
###########.R.######################.#########
###########.R.######################..########
##########..R..######################.########
#########...R...#####################.########
########....R....####################.########
########...R.....T##########.........#########
#########...R.......................##########
##########...R....T.......###################
###########..R......#########################
############.......##########################
############..T..############################
############.....############################
############..S..############################
############.....############################
#############.E.#############################
##############################################`.trim().split('\n').map(r => r.padEnd(46, '#'));
export const MX = 2000, TILE = 4, MW = 46 * TILE, MH = LAYOUT.length * TILE;
export const open = (c: number, r: number) => (LAYOUT[r]?.[c] ?? '#') !== '#';
export const tile = (c: number, r: number): [number, number] => [MX + (c + .5) * TILE, (r + .5) * TILE];
export const find = (ch: string): [number, number][] => { const o: [number, number][] = []; LAYOUT.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === ch) o.push(tile(c, r)); }); return o; };
const NX = MW + 1, NZ = MH + 1, D = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const c = Math.min(45, Math.floor(i / TILE)), r = Math.min(LAYOUT.length - 1, Math.floor(j / TILE)); let hereOpen = open(c, r); if (i % TILE === 0 && !open(c - 1, r)) hereOpen = false; if (j % TILE === 0 && !open(c, r - 1)) hereOpen = false; let b = 16; for (let y = r - 4; y <= r + 4; y++) for (let x = c - 4; x <= c + 4; x++) if (open(x, y) !== hereOpen) { const dx = Math.max(x * TILE - i, 0, i - (x + 1) * TILE), dz = Math.max(y * TILE - j, 0, j - (y + 1) * TILE); b = Math.min(b, Math.hypot(dx, dz)); } D[j * NX + i] = hereOpen ? b : -b; }
for (let p = 0; p < 2; p++) { const S = D.slice(); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { let s = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) s += S[(j + y) * NX + i + x]; D[j * NX + i] = s / 9; } }
/** signed distance to the wall in metres, positive in the open */
export function wall(x: number, z: number) { x = Math.min(NX - 1.01, Math.max(0, x - MX)); z = Math.min(NZ - 1.01, Math.max(0, z)); const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, o = j * NX + i; return (D[o] * (1 - u) + D[o + 1] * u) * (1 - v) + (D[o + NX] * (1 - u) + D[o + NX + 1] * u) * v; }
export const floorY = (x: number, z: number) => Math.sin(x * .31 + 1) * Math.cos(z * .27) * .14 + Math.sin(x * .83) * Math.sin(z * .71) * .05;
export const ceilY = (x: number, z: number) => 3.1 + Math.min(Math.max(wall(x, z), 0), 12) * .62 + Math.sin(x * .4) * Math.cos(z * .37) * .5;
export function resolveMine(x: number, z: number, r: number): [number, number, boolean] { let hit = false; for (let k = 0; k < 4; k++) { const d = wall(x, z), w = r + .3 - d; if (w <= 0) break; hit = true; const e = .4; let gx = wall(x + e, z) - wall(x - e, z), gz = wall(x, z + e) - wall(x, z - e); const l = Math.hypot(gx, gz) || 1; x += gx / l * w; z += gz / l * w; } return [x, z, hit]; }
