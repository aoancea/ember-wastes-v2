// CC0 assets from https://polyhaven.com used by the game.
// Order of LAYERS is the texture-array index used by the shaders (see src/engine/layers.ts).
export const LAYERS = [
  'red_sand', 'gravelly_sand', 'mud_cracked_dry_03', 'red_mud_stones', 'cliff_side', 'tiger_rock', 'red_dirt_mud_01',
  'dense_sand', 'rough_wood', 'wood_planks', 'thatch_roof_angled', 'brown_leather', 'poly_wool_herringbone',
  'metal_plate_02', 'rock_wall_16', 'palm_bark', 'rusty_metal_02', 'rock_face', 'sand_03', 'medieval_wood',
];
// id -> list of triangle budgets (one per LOD)
export const MODELS = {
  namaqualand_boulder_02: [6000, 900], namaqualand_boulder_03: [5000, 800], namaqualand_boulder_04: [5000, 800],
  namaqualand_boulder_05: [5000, 800], namaqualand_boulder_06: [6000, 900],
  namaqualand_cliff_01: [14000, 2600], namaqualand_cliff_02: [16000, 3000],
  quiver_tree_01: [26000, 6000], quiver_tree_02: [22000, 5000], jacaranda_tree: [60000, 16000],
  dead_quiver_trunk: [5000, 1000], dead_tree_trunk: [7000, 1200],
  shrub_04: [12000, 3000], wild_rooibos_bush: [16000, 4000], searsia_burchellii: [30000, 7000],
  wine_barrel_01: [5000], wooden_crate_02: [5200], wooden_bucket_01: [3500], stone_fire_pit: [3900],
  brass_pot_01: [3700], wooden_lantern_01: [5000], treasure_chest: [9000], cannon_01: [9000],
  sand_rocks_small_01: [9000, 2500],
};
