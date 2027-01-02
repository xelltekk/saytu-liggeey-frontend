import { ref, onBeforeUnmount } from 'vue'

export function bounds(view, position, expanded) {
  const gap = expanded ? 0 : view.width < 600 ? 10 : 20
  const width = expanded ? view.width : Math.min(414, view.width - 2 * gap)
  const height = expanded ? view.height : Math.min(610, Math.round(view.height * .8), view.height - 2 * gap)
  const clamp = (v,min,max) => Math.min(max, Math.max(min, v ?? max))
  const x = clamp(position?.x, gap, view.width - gap - width)
  const y = clamp(position?.y, gap, view.height - gap - height)
  return {left:x + (view.offsetLeft || 0), top:y + (view.offsetTop || 0), width, height}
}

export function useAssistantWindow(panel) {
  const visible=ref(false), expanded=ref(false), frame=ref({})
  let position, pointer, viewport
  function layout(){
    const view=window.visualViewport || {width:window.innerWidth,height:window.innerHeight}
    const rect=bounds(view,position,expanded.value)
    frame.value=Object.fromEntries(Object.entries(rect).map(([key,value])=>[key,value+'px']))
  }
  function openWindow(){
    if(visible.value)return
    viewport=window.visualViewport || window
    viewport.addEventListener('resize',layout)
    if(viewport!==window)viewport.addEventListener('scroll',layout)
    layout()
    visible.value=true
    panel.value.show()
  }
  function closeWindow(){
    pointer=null
    visible.value=false
    viewport?.removeEventListener('resize',layout)
    viewport?.removeEventListener('scroll',layout)
  }
  function expand(){
    expanded.value=!expanded.value
    layout()
  }
  function startDrag(e){
    if(expanded.value || !e.isPrimary || e.button!==0 || e.target.closest('button'))return
    const box=panel.value.getBoundingClientRect()
    pointer={id:e.pointerId,x:e.clientX-box.left,y:e.clientY-box.top}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e){
    if(pointer?.id!==e.pointerId)return
    position={x:e.clientX-pointer.x-(viewport.offsetLeft||0), y:e.clientY-pointer.y-(viewport.offsetTop||0)}
    layout()
  }
  function endDrag(){pointer=null}
  onBeforeUnmount(closeWindow)
  return {visible,expanded,frame,openWindow,closeWindow,expand,startDrag,move,endDrag}
}
