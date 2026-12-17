import { Color, Float32BufferAttribute, LatheGeometry, Mesh, MeshStandardMaterial, Vector2 } from 'three'

// A short inspection stand, matching the upper surface of a street line.
// The ferrules rest on the turntable. One strip of vertices per change
// of material keeps the entire prop in a single draw.
export const wireHeight=.222
export function conductor() {
  const rubber=0x15212b, painted=0xcbd7d3, metal=0x536674
  const gold=0xffa415, cyan=0x30ebf9
  const end=[
    [.476,.093,painted],[.479,.093,rubber],[.486,.093,rubber],
    [.493,.106,metal],[.500,.112,metal],[.513,.112,rubber],
    [.518,.112,cyan],[.536,.112,cyan],[.539,.112,rubber],
    [.55,.112,rubber],[.561,.129,gold],[.569,.129,gold],
    [.57,.129,rubber],[.592,.129,rubber],[.593,.129,gold],
    [.616,.129,gold],[.623,.118,rubber],[.631,.118,metal],
    [.635,.114,metal],[.635,.088,rubber],[.636,.081,metal],
    [.637,.074,rubber],[.629,.073,rubber],[.629,.042,rubber],
    [.632,.041,cyan],[.632,.036,cyan],[.632,.035,rubber],[.632,0,rubber],
  ]
  const profile=[...end.map(([z,r,c])=>[-z,r,c]).reverse(),...end]
  const geometry=new LatheGeometry(profile.map(([z,r])=>new Vector2(r,z)),24)
  const color=new Color(),colors=[]
  const count=geometry.getAttribute('position').count
  for(let i=0;i<count;i++) {
    color.setHex(profile[i%profile.length][2])
    colors.push(color.r,color.g,color.b)
  }
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.rotateX(Math.PI/2)
  const mesh=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,metalness:.29,roughness:.41}))
  mesh.name='Cabo de ensaio'
  mesh.castShadow=mesh.receiveShadow=true
  mesh.position.y=wireHeight-.093
  mesh.visible=false
  return mesh
}
