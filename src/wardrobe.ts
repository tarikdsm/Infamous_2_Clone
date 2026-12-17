import type { Save } from './save.ts'

export const headStyles = [
  { id:'capuz', name:'Capuz', description:'Capuz alto com forro da cor da jaqueta.' },
  { id:'trancas', name:'Tranças', description:'Tranças presas no alto com um fecho de cobre.' },
  { id:'lenco', name:'Lenço', description:'Lenço de oficina com nó lateral e coque trançado.' },
  { id:'visor', name:'Visor', description:'Lentes azul-petróleo com aro de cobre.' },
] as const
export type HeadStyle = typeof headStyles[number]['id']

export const faceStyles = [
  { id:'mascara', name:'Máscara', description:'Tecido escuro ajustado sobre o nariz e a boca.' },
  { id:'livre', name:'Sem máscara', description:'Rosto descoberto, com expressões durante o movimento.' },
  { id:'filtro', name:'Respirador', description:'Proteção de oficina com filtros laterais.' },
] as const
export type FaceStyle = typeof faceStyles[number]['id']

export const patterns = [
  { id:'lisa', name:'Original', description:'Sarja lisa com o emblema de Íris.' },
  { id:'faixa', name:'Rastro', description:'Faixa diagonal de corrida.' },
  { id:'mosaico', name:'Mosaico', description:'Ondas do calçadão de Porto Âmbar.' },
  { id:'guarda', name:'Sentinela', description:'Blindagem com detalhes refletores.' },
  { id:'aurora', name:'Aurora', description:'Fios luminosos com reflexos iridescentes.' },
] as const
export type Pattern = typeof patterns[number]['id']
export function patternIndex(id: Pattern) {
  return patterns.findIndex(p=>p.id===id)
}
type Progress = {
  save: Save
  activities: { cells: {id:string}[]; routes: {id:string;gold:number}[] }
  battle: { arenas: {mark:{id:string}}[] }
}

/** Derive rewards from existing records so earlier saves also earn the new gear. */
export function patternProgress(id: Pattern, { save, activities:a, battle:b }: Progress) {
  const goal=(count:number,total:number,action:string)=>({
    open: total>0 && count===total, task:action+'  ·  '+count+' / '+total,
  })
  if(id==='mosaico') return goal(a.cells.filter(c=>save.cells.includes(c.id)).length,a.cells.length,'Encontre as células')
  if(id==='guarda') return goal(b.arenas.filter(ar=>save.arenas.includes(ar.mark.id)).length,b.arenas.length,'Vença as arenas')
  if(id==='aurora') return goal(a.routes.filter(r=>save.records[r.id]>0 && save.records[r.id]<=r.gold).length,a.routes.length,'Ganhe ouro nas provas')
  return {open:true,task:''}
}
export function equipped(progress: Progress): Pattern {
  const id=progress.save.settings.pattern
  return patternProgress(id,progress).open ? id : 'lisa'
}
