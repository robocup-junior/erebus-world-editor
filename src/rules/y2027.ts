// RoboCupJunior Rescue Simulation 2027 (final rules updated 2026-12-22), played on Erebus 27 (Webots
// R2025a). What changes from 2026: contact tiles (floors v2), smiley victims (tokens v2) and the world
// file of Erebus 27; the rule numbers of the wall tokens move from 3.7 to 3.8.
import type { Ruleset } from './types';
import { geometry } from './parts/geometry/v1';
import { rooms } from './parts/rooms/v1';
import { floors } from './parts/floors/v2';
import { passages } from './parts/passages/v1';
import { tokens } from './parts/tokens/v2';
import * as scoring from './parts/scoring/v1';
import { exporter } from './parts/export/erebus27/index';

export const rules: Ruleset = {
    year: 2027,
    draft: false,
    book: 'https://junior.robocup.org/wp-content/uploads/2026/11/RCJRescueSimulation2027-final.pdf',
    classic: '',                    // made in this editor only
    geometry: geometry,
    rooms: rooms,
    floors: floors,
    passages: passages,
    tokens: tokens,
    scoring: scoring,
    export: exporter,
    refs: {
        passageWalls: '3.3.4',      // a passage tile: walls on two sides, one way in and one way out
        start: '3.3.5',             // the starting tile is one of the tiles of area 1
        obstacles: '3.6.3',         // obstacles: on a tile, off its edges, one to a tile
        oneKind: '5.6.10.b.iii',    // swamp, hole, checkpoint, contact, start, obstacle and passage are exclusive
        reach: '3.2.4',             // no tokens where the robot cannot go
        room4Checkpoint: '3.5.3',   // a checkpoint right behind each passage into area 4
        passageTokens: '3.8.2, 3.8.5', // no smiley victims or cognitive targets in the passages between areas
        scoring: '5.6'
    }
};
