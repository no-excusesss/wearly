import type { OutfitPlan } from './types';
export function localDay(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
export function tripDays(start: string, end: string) {
  const days:string[]=[];const date=new Date(`${start}T12:00:00`);const last=new Date(`${end}T12:00:00`);
  if(!Number.isFinite(date.getTime())||!Number.isFinite(last.getTime())||last<date) return days;
  while(date<=last&&days.length<31){days.push(localDay(date));date.setDate(date.getDate()+1);}return days;
}
const escapeCalendar=(value:string)=>value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
export function downloadCalendar(plans: OutfitPlan[]) {
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Wearly//Outfit Planner//EN','CALSCALE:GREGORIAN'];
  for(const plan of plans){const start=new Date(`${plan.date}T${plan.time||'08:00'}:00`);const end=new Date(start.getTime()+3600000);const stamp=(date:Date)=>date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');lines.push('BEGIN:VEVENT',`UID:${plan.id}@wearly.local`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(start)}`,`DTEND:${stamp(end)}`,`SUMMARY:${escapeCalendar(plan.title)}`,`DESCRIPTION:${escapeCalendar(`${plan.occasion} outfit. ${plan.notes}`)}`,'END:VEVENT');}
  lines.push('END:VCALENDAR');downloadText('wearly-outfit-plans.ics',lines.join('\r\n'),'text/calendar');
}
export function downloadText(name:string,content:string,type='text/plain'){const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
