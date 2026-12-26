import { createChangeEventDetails,REASONS } from '../events'
import type {PageReader} from './bridge'
import type {AnyInstance,BoundPart,JsonSchema} from '../primitive'

export type Schema=JsonSchema & {anyOf?:readonly Schema[],additionalProperties?:boolean|Schema,maxLength?:number,maxItems?:number,pattern?:string}
export interface Action {
 name:string
 key?:string
 params:Record<string,Schema>
 optional?:string[]
}
export interface Policy {
 actions:Action[]
 press:readonly string[]
 reason?:string
 person?:string
}
export const set=(key:string,type:Schema):Action=>({name:'set'+key[0].toUpperCase()+key.slice(1),key,params:{[key]:type}})
export const command=(name:string,params:Record<string,Schema>={},optional?:string[]):Action=>({name,params,optional})
export const allow=(...actions:Action[]):Policy=>({actions,press:[]})
export const bool:Schema={type:'boolean'}
export const open=set('open',bool)
export const text:Schema={type:'string',maxLength:200}
export const number:Schema={type:'number'}
export const integer:Schema={type:'integer'}
export const array=(items:Schema):Schema=>({type:'array',items,maxItems:100})
export const one=(...anyOf:Schema[]):Schema=>({anyOf})
export const nullable=(schema:Schema)=>one(schema,{type:'null'})
export const record=(properties:Record<string,Schema>):Schema=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
export const choice=(...values:string[]):Schema=>({type:'string',enum:values})
export const value=(schema:Schema)=>set('value',schema)
export const same=(a:unknown,b:unknown):boolean=>Object.is(a,b)||(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>same(v,b[i])))
export type Target={instance:AnyInstance,main:BoundPart,parts:BoundPart[]}

const nativeText=new Set(['input','textarea-autosize','inline-completion-input','prompt-input-input','search-field','masked-input','mention-input','phone-input'])
export function applicable(target:Target,action:Action,reader:PageReader){
 const kind=target.instance.primitive.name
 if(kind==='masked-input'&&reader.marks(target.main).confirm===undefined)return false
 if(kind==='phone-input'&&reader.marks(target.main).confirm===undefined)return false
 if(nativeText.has(kind)&&action.key==='value')return !!reader.control(target.main)
 return true
}

export function prepare(target:Target,action:Action,args:Record<string,any>,reader:PageReader){
 const {instance,main,parts}=target
 const kind=instance.primitive.name
 const state=instance.state as Record<string,any>
 const options=instance.options as Record<string,any>
 const key=action.key
 const next=key?args[key]:undefined
 const before=key?state[key]:undefined
 const details=createChangeEventDetails(REASONS.none,undefined,main.el)
 const control=key==='value'&&nativeText.has(kind)?reader.control(main):undefined
 if(['slider','number-field','rating','image-compare','angle-slider','currency-input'].includes(kind)&&next!==null){
 const values=Array.isArray(next)?next:[Number(next)]
 const min=options.min??(kind==='rating'?0:-Infinity)
 const max=options.max??Infinity
 const step=Number(options.step??0)
 if(values.length!==(Array.isArray(before)?before.length:1)||values.some((v,i)=>!Number.isFinite(v)||v<min||v>max||(i>0&&v<values[i-1]+step*(options.minStepsBetweenValues??0))||(step>0&&Math.abs((v-(options.min??0))/step-Math.round((v-(options.min??0))/step))>1e-7)))return
 }
 if(kind==='image-cropper'&&(next.width<=0||next.height<=0||next.x<0||next.y<0))return
 if(kind==='splitter'&&(!before||Object.keys(next).length!==Object.keys(before).length||Object.keys(next).some(k=>!Object.hasOwn(before,k)||next[k]<0)))return
 if(key==='snapPoint'&&!options.snapPoints?.includes(next))return
 if(key==='width'&&(next<=0||next<options.minWidth||next>options.maxWidth))return
 if(kind.startsWith('color-')&&key==='value'&&next!==null&&!/^#[a-f0-9]{6}([a-f0-9]{2})?$/i.test(next))return
 const execute=()=>{
 const api=instance.api as Record<string,any>
 if(control)return control.write(next)
 if(action.name==='validate')return api.validate(args.fieldName)
 if(kind==='editable')return key?api.change(key,next,details):api.controller[action.name](details.event)
 if(kind==='search-highlight'&&key==='query')return api.changeQuery(next,details)
 if(kind==='rating')return api.commit(next,details)
 if(kind==='number-field'){
 api.hiddenInputChange(details.event,{valueAsNumber:next??NaN})
 api.syncText()
 return
 }
 if(['slider','angle-slider','image-compare'].includes(kind)){
 const applied=api['~change']('value',next,{reason:REASONS.inputChange,event:details.event,details:{activeThumbIndex:0}})
 if(applied)options.onValueCommitted?.(next,details)
 return applied
 }
 if(key==='snapPoint')return api.setActiveSnapPoint(next,details)
 if(kind==='spotlight'&&key==='value')return api.changeQuery(next,details)
 if(kind==='autocomplete'&&key==='value')return api.rootController.setInputValue(next,details)
 if(kind==='color-picker'&&key==='value')return api.setRaw(next,details)
 if(kind==='color-swatch-picker')return api.select(next,details)
 if(key==='pressed')return before===next||api.toggle(details.event)
 if(key==='open'){
 const trigger=parts.find(p=>p.slot==='trigger')??main
 const owner=api.setOpen?api:options.popover
 if(!owner)return false
 return owner.setOpen(next,createChangeEventDetails(REASONS.none,undefined,trigger.el))
 }
 if(key&&instance.primitive.options[key]?.controlled)return api['~change'](key,next,details)
 return false
 }
 return {key,before,next,execute,valid:()=>!key||same(state[key],before)&&(!control||reader.control(main)?.element===control.element&&reader.control(main)?.value===control.value),accepted:()=>!key||same(state[key],next)&&(!control||reader.control(main)?.value===next)}
}
