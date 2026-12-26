import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { children, manifest } from '../../packages/ui-core/src/agent/manifest'

const root=resolve(import.meta.dirname,'../..')
const helpers=new Set(['unstable-carousel-controls','use-render','unstable-use-media-query','unstable-ref','unstable-tanstack-table','merge-props','types','utils','filter-dropdown'])

export function coverage(source:string,actual:Iterable<string>, declared:Iterable<string>) {
 const a=new Set(actual), b=new Set(declared)
 return [...a].filter(k=>!b.has(k)).map(k=>source+' missing policy: '+k)
 .concat([...b].filter(k=>!a.has(k)).map(k=>source+' stale policy: '+k))
}

export function checkAgent(){
 const problems:string[]=[]
 const components=Object.keys(manifest)
 const docs=JSON.parse(readFileSync(resolve(root,'scripts/ui/reports/docs/index.json'),'utf8'))
 problems.push(...coverage('docs',docs.components.map((c:{id:string})=>c.id),components))
 for(const adapter of ['web','vue','angular','svelte','solid','react']){
 const dir=resolve(root,'packages/ui-'+adapter+'/src')
 const ids=readdirSync(dir,{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name!=='internals'&&!helpers.has(d.name)).map(d=>d.name)
 problems.push(...coverage(adapter,ids,components))
 for(const id of ids)if(!readdirSync(resolve(dir,id)).includes('index.ts'))problems.push(adapter+' missing export: '+id)
 }
 const exports=new Set<string>()
 for(const pkg of ['core','dom']){
 const dir=resolve(root,'packages/ui-'+pkg+'/src')
 for(const path of readdirSync(dir,{recursive:true,encoding:'utf8'})){
 if(!path.endsWith('.ts'))continue
 const source=readFileSync(resolve(dir,path),'utf8')
 for(const match of source.matchAll(/\bexport\s+(?:const|let|var)\s+(\w+)Primitive\b/g))exports.add(match[1])
 for(const block of source.matchAll(/\bexport\s*\{([^}]+)\}/g)){
 for(const entry of block[1].split(',')){
 const match=/(\w+)Primitive$/.exec(entry.trim())
 if(match&&match[1]!=='define')exports.add(match[1])
 }
 }
 }
 }
 const expected=[...components.filter(k=>k!=='hotkeys'&&k!=='color-mode'),...Object.keys(children)]
 problems.push(...coverage('primitive export',exports,expected.map(id=>id.replace(/-(\w)/g,(_,c:string)=>c.toUpperCase()))))
 for(const [id,p] of Object.entries({...manifest,...children})){
 if(!p.actions.length&&(!('reason' in p)||!p.reason))problems.push('missing reason: '+id)
 }
 return problems
}
if(import.meta.main){
 const errors=checkAgent()
 if(errors.length)throw new Error(errors.join('\n'))
}
