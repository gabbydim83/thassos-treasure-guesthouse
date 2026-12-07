/* The date-only, half-open room booking model. No local timezone arithmetic. */
(function(root){
'use strict';
const epoch=s=>Date.parse(s+'T00:00:00Z');
const iso=ms=>new Date(ms).toISOString().slice(0,10);
const addDays=(date,n)=>iso(epoch(date)+n*86400000);
const nights=(start,end)=>Math.round((epoch(end)-epoch(start))/86400000);
const overlaps=(aStart,aEnd,bStart,bEnd)=>aStart<bEnd && aEnd>bStart;
const nightOccupied=(booking,day,room)=>
 ['deposit','full','legacy_paid'].includes(booking.status)
 && booking.rooms.includes(Number(room)) && booking.check_in<=day && day<booking.check_out;
const validStay=(a,b)=>/^\d{4}-\d{2}-\d{2}$/.test(a)&&/^\d{4}-\d{2}-\d{2}$/.test(b)&&a<b;
root.TreasureCalendarLogic={epoch,iso,addDays,nights,overlaps,nightOccupied,validStay};
})(typeof window==='undefined'?globalThis:window);
