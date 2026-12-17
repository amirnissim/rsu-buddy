// Shared fixture: Lara Brin (fictional sample person) loaded from /assets/data.js
global.window = {}; require('../../assets/market.js'); require('../../assets/data.js');
const D = window.RSUData, M = window.RSUMarket;
module.exports = { D, M, lara: D.EXAMPLE };
