import type {Data} from './model';
export const workforceTargetRevision='workforce-87-92-2026-12-19';
export function applyRequestedWorkforceTarget(data:Data):Data{
 if(data.workforceTargetRevision===workforceTargetRevision)return data;
 return {...data,settings:{...data.settings,workforceTarget:{min:87,max:92}},workforceTargetRevision};
}
