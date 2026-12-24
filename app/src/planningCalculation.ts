import {plan} from './engine';
import {analyseMaterials} from './materialCoverage';
import type {Data,Plan} from './model';
import type {MrpResult} from './mrpModel';

export type PlanningCalculation={plan:Plan|null;coverage:MrpResult;error:string};
export const emptyCoverage=():MrpResult=>({materials:[],cells:{},unmapped:[],incompleteOperations:[],unresolvedOrders:[]});
export function calculatePlanning(data:Data):PlanningCalculation{
 try{const result=plan(data);return {plan:result,coverage:analyseMaterials(data,result),error:''}}
 catch(error){return {plan:null,coverage:emptyCoverage(),error:error instanceof Error?error.message:String(error)}}
}
