/** The pages of the daily work: the same for an account and for a shared device. page(box, v, sub, live): v says where we are and what may be done. */
import * as menu from './menu.js';
import * as tables from './tables.js';
import * as kitchen from './kitchen.js';
import * as bill from './bill.js';
import * as bookings from './bookings.js';
import * as shifts from './shifts.js';

export const DAILY = { tables: tables.page, kitchen: kitchen.page, bill: bill.page, bookings: bookings.page, shifts: shifts.page, menu: menu.page };
