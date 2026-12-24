export type MaterialReceipt={id:string;quantity:number;date:string|null;status:'planned'|'received';receivedOn?:string};
export type Material={code:string;name:string;unit:string;onHand:number|null;receipts:MaterialReceipt[];sourceRow:number|null};
export type BomLine={id:string;project:string;department:string;component:string;material:string;unit:string;usage:number|null;sourceQuantity:number|null;name:string;alternative:string;sourceRow:number|null;enabled:boolean;basis:'production'|'shipment';operation?:string};
export type MrpState={revision:string;sourceName:string;stockDate:string;materials:Material[];bom:BomLine[];noMaterialOperations:string[];updatedAt?:string};
export type MaterialStatus='covered'|'shortage'|'late'|'unknown'|'none';
export type MaterialBalance={material:Material;requirement:number;scheduled:number;unscheduled:number;transit:number;balance:number|null;shortage:number;firstShortage:string|null;status:MaterialStatus;timeline:{date:string;consumed:number;received:number;balance:number|null}[];incomplete:string[]};
export type MrpResult={materials:MaterialBalance[];cells:Record<string,{status:MaterialStatus;materials:string[]}>;unmapped:BomLine[];incompleteOperations:string[];unresolvedOrders:string[]};
