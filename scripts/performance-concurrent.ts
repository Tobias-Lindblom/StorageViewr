/** Own temporary database only. Controlled legacy/v1 service comparison, two actors. */
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {MongoMemoryReplSet} from "mongodb-memory-server";
import {Types} from "mongoose";
import {connectDb} from "../src/lib/server/db";
import {api} from "../src/lib/server/api";
import type {TenantContext} from "../src/lib/server/tenant";
import {Product} from "../src/models/product";
import {Warehouse} from "../src/models/warehouse";
import {Location} from "../src/models/location";
import {User} from "../src/models/user";
import {InventoryLevel} from "../src/models/inventory-level";
import {InventorySession} from "../src/models/inventory-session";
import {InventorySessionLocation} from "../src/models/inventory-session-location";
import {InventoryCount} from "../src/models/inventory-count";
import {InventoryCountOperation} from "../src/models/inventory-count-operation";
import {InventoryDiscrepancy} from "../src/models/inventory-discrepancy";
import {startInventory,saveLocationCount} from "../src/features/inventory/sessions";
import {getInventory,type InventoryPlace} from "../src/features/inventory/session-queries";
import {resolveInventoryLocation} from "../src/features/scanner/service";
const samples=Number(process.env.PERFORMANCE_SAMPLES ?? 100);
assert.ok(Number.isInteger(samples) && samples>=100 && samples<=200);
process.env.PERFORMANCE_LOGGING="1";process.env.APP_URL="http://localhost:3000";
type Metric={databaseCommands:number;responseBytes:number;transactionRetries:number;phases?:{transaction?:number}};
let captured:Metric[]=[];
const output=console.info;
console.info=(...args)=>{try {const row=JSON.parse(String(args[0]));if(row.type==="request-performance")captured.push(row);}catch{}};
function quantiles(values:number[]) {const sorted=[...values].sort((a,b)=>a-b);return {p50:Math.round(sorted[Math.ceil(sorted.length*.5)-1]*10)/10,p95:Math.round(sorted[Math.ceil(sorted.length*.95)-1]*10)/10};}
async function main(){
 const mongo=await MongoMemoryReplSet.create({replSet:{count:1,storageEngine:"wiredTiger"}});
 process.env.MONGODB_URI=mongo.getUri();process.env.MONGODB_DB="storageviewr_concurrent_performance";
 const db=await connectDb();
 try{
  for(const model of [Product,Warehouse,Location,User,InventoryLevel,InventorySession,InventorySessionLocation,InventoryCount,InventoryCountOperation,InventoryDiscrepancy]){await model.createCollection();await model.createIndexes();}
  const datasets=[];
  for(const distribution of ["uniform","skewed"]){
   const context:TenantContext={organizationId:new Types.ObjectId(),userId:new Types.ObjectId(),role:"admin"};
   const other={...context,userId:new Types.ObjectId()};
   const warehouse=await Warehouse.create({organizationId:context.organizationId,name:"Synthetic",code:"PERF"});
   const locations=await Location.insertMany(Array.from({length:200},(_,i)=>({organizationId:context.organizationId,warehouseId:warehouse._id,zone:"A",shelf:String(i).padStart(3,"0"),position:"01",code:"A-"+String(i).padStart(3,"0")+"-01",qrToken:randomBytes(24).toString("hex")})));
   const products=await Product.insertMany(Array.from({length:2000},(_,i)=>({organizationId:context.organizationId,name:"Synthetic product "+String(i).padStart(4,"0"),sku:"PERF-"+i,unitValue:"1.0000"})));
   await InventoryLevel.insertMany(products.map((product,i)=>({organizationId:context.organizationId,warehouseId:warehouse._id,productId:product._id,locationId:locations[distribution==="uniform"?i%200:i<500?0:1+(i-500)%198]._id,quantity:10,version:1})));
   const inventory=await startInventory(context,{name:"Synthetic",warehouseId:String(warehouse._id),locationIds:locations.map(row=>String(row._id))});
   const modes=[];
   for(const compact of [false,true]){
    const warm:Array<{batchMs:number;workflowMs:number[];putMs:number[];commands:number;bytes:number;transactionMs:number[];retries:number}>=[];
    for(let iteration=0;iteration<=samples;iteration++){
     const places: InventoryPlace[]=[];
     for(const index of [0,1])places.push((await resolveInventoryLocation(context,inventory.id,{qr:"/location/"+locations[index].qrToken})).place);
     captured=[];
     const batchStart=performance.now();
     const actors=await Promise.all([context,other].map(async(actor,index)=>{
      const place=places[index];
      const input={expectedRevision:place.revision,confirmReplace:true,confirmComplete:true,rows:place.rows.map(row=>({productId:row.productId,expectedVersion:row.currentVersion,countedQuantity:10}))};
      const started=performance.now();
      const saved=await api(new Request("http://localhost/count"),()=>saveLocationCount(actor,inventory.id,place.id,input,compact?randomUUID():undefined),200,"inventory.count");
      assert.equal(saved.status,200);await saved.json();
      const putMs=performance.now()-started;
      if(!compact){const read=await api(new Request("http://localhost/inventory"),()=>getInventory(actor,inventory.id),200,"inventory.reload");assert.equal(read.status,200);await read.json();}
      return {putMs,workflowMs:performance.now()-started};
     }));
     const batchMs=performance.now()-batchStart;
     if(iteration)warm.push({batchMs,workflowMs:actors.map(row=>row.workflowMs),putMs:actors.map(row=>row.putMs),commands:captured.reduce((sum,row)=>sum+row.databaseCommands,0),bytes:captured.reduce((sum,row)=>sum+row.responseBytes,0),transactionMs:captured.flatMap(row=>row.phases?.transaction===undefined?[]:[row.phases.transaction]),retries:captured.reduce((sum,row)=>sum+row.transactionRetries,0)});
    }
    assert.equal((await getInventory(context,inventory.id)).counted,2);
    modes.push({contract:compact?"place-v1":"legacy plus blocking full GET",warmBatches:samples,actorSamples:samples*2,batchMs:quantiles(warm.map(row=>row.batchMs)),workflowMs:quantiles(warm.flatMap(row=>row.workflowMs)),putMs:quantiles(warm.flatMap(row=>row.putMs)),transactionMs:quantiles(warm.flatMap(row=>row.transactionMs)),databaseCommandsPerBatch:quantiles(warm.map(row=>row.commands)),responseBytesPerBatch:quantiles(warm.map(row=>row.bytes)),transactionRetries:warm.reduce((sum,row)=>sum+row.retries,0)});
   }
   datasets.push({products:2000,locations:200,distribution,rowsOnSelectedPlaces:distribution==="uniform"?[10,10]:[500,8],modes});
  }
  output(JSON.stringify({date:new Date().toISOString(),node:process.version,mongoose:db.version,mongodb:(await db.connection.db!.admin().serverInfo()).version,method:"in-process services + JSON; two actors concurrently recount distinct places in the same warehouse, existing shared locks; legacy then v1 on the same fixtures, one first invocation excluded per mode; no HTTP/browser/camera",datasets},null,2));
 }finally{await db.disconnect();await mongo.stop();}
}
void main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{console.info=output;});
