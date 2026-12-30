import { inject, provide, watch } from 'vue'
import { useRoute } from 'vue-router'
import { canPrepare, routes } from './assistantActions.mjs'

const key=Symbol('assistantTransfer')

// Aucun champ métier dans l’URL ou le stockage du navigateur.
export function provideAssistantTransfer(identity,access) {
  let pending=null
  watch(identity,()=>{ pending=null },{flush:'sync'})
  provide(key,{
    prepare(kind,payload) {
      if (!routes[kind] || !canPrepare(kind,access.value)) return null
      const id=crypto.randomUUID()
      pending={kind,id,payload}
      // Keep the current cash register instance and its unsaved basket.
      if(kind==='order')return {name:routes[kind],params:{module:'commandes_clients',id:'nouveau'},query:{assistantDraft:id}}
      if(kind==='sale')return {name:routes[kind],query:{assistantSale:id,tab:'vente'}}
      if(kind==='payment')return {name:routes[kind],params:{id:payload.id},query:{assistantDraft:id,tab:'paiements'}}
      return {name:routes[kind],query:{assistantDraft:id,tab:'saisie'}}
    },
    take(kind,route) {
      if (!pending || pending.kind!==kind || route.name!==routes[kind] ||
          (kind==='sale'?route.query.assistantSale:route.query.assistantDraft)!==pending.id || !canPrepare(kind,access.value)) return null
      if(kind==='order' && (route.params?.module!=='commandes_clients'||route.params?.id!=='nouveau'))return null
      if(kind==='payment' && String(route.params?.id)!==String(pending.payload.id))return null
      const value=pending.payload
      pending=null
      return value
    },
    cancel(){pending=null},
    identity,
  })
}

export function useAssistantTransfer() {return inject(key,null)}
export function takeAssistantDraft(kind) {
  const transfer=useAssistantTransfer()
  const route=useRoute()
  return transfer?.take(kind,route)
}
