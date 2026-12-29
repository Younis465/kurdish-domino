// Coins, shared by the server (which decides) and the phones (which only show).
export const START_COINS = 1000;
export const GIFT = 200, GIFT_EVERY = 24 * 3600e3; // for coming back, once in 24 hours
export const TABLES = { gulale: 500, firuze: 700, qela: 800, shew: 900, ala: 1000 }; // price of each table
export const STAKES = [0, 50, 100, 250, 500, 1000]; // coins each player puts in; the winner takes them all
export const REWARD = { win: 100, lose: 25, botWin: 25, botLose: 5 }; // for a finished match
