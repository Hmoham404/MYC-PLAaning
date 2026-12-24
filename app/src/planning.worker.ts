import {calculatePlanning} from './planningCalculation';
import type {Data} from './model';

self.onmessage=(event:MessageEvent<Data>)=>self.postMessage(calculatePlanning(event.data));
