import * as T from 'three'
import {east,north,nx,nz,heights,rng,trees,mix,smooth,lakeLevel} from './land.ts'
import {treesGeometry} from './models'

export const sun=new T.Vector3(.69,.48,-.55).normalize()
function randomMap(){
  const data=new Uint8Array(256*256),roll=rng(199)
  for(let i=0;i<data.length;i++)data[i]=roll()*256
  const tex=new T.DataTexture(data,256,256,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

// Only one channel is sampled for the baked forest shadows. Stamp the
// ellipses into R8 directly, without retaining an RGBA canvas on mobile.
function forestShade(){
  const width=1536,height=3072,data=new Uint8Array(width*height).fill(255)
  const c=Math.cos(.64),s=Math.sin(.64)
  for(const t of trees){
    const cx=(t.x/2400+.5)*width-t.h*.24,cy=t.z/6400*height-t.h*.13
    const a=t.h*.39,b=t.h*.102
    const x0=Math.max(0,Math.floor(cx-a)),x1=Math.min(width,Math.ceil(cx+a))
    const y0=Math.max(0,Math.floor(cy-a)),y1=Math.min(height,Math.ceil(cy+a))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-cx,dy=(y+.5-cy)*6400/4400
      const u=(dx*c+dy*s)/a,v=(dy*c-dx*s)/b
      const coverage=Math.min(1,.5+.5*b*(1-u*u-v*v))
      const i=y*width+x
      if(coverage>0)data[i]=Math.round(data[i]*(1-.32*coverage))
    }
  }
  const tex=new T.DataTexture(data,width,height,T.RedFormat)
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

const common=`
  uniform sampler2D grain;
  uniform vec3 sunlight;
  uniform float details;
  varying vec3 pos;
  float n(vec2 p){return texture2D(grain,p/256.).r;}
  float fb(vec2 p){
    mat2 m=mat2(1.63,1.21,-1.21,1.63);
    float base=.53*n(p)+.265*n(m*p);
    // Replace the two finest octaves with their mean at low resolution.
    if(details<.5)return base+.1025;
    return base+.14*n(m*m*p)+.065*n(m*m*m*p);
  }
  vec3 horizon(vec3 dir){
    float glow=pow(max(0.,dot(dir,sunlight)),5.);
    return vec3(.79,.871,.91)+glow*vec3(.29,.145,.05);
  }
`
const skyFrag=common+`
  void main(){
    vec3 dir=normalize(pos-cameraPosition);
    float d=max(0.,dot(dir,sunlight)),h=max(0.,dir.y);
    vec3 col=mix(horizon(dir),vec3(.14,.41,.69),1.-exp(-h*3.1));
    col+=vec3(.43,.29,.15)*pow(d,15.);
    vec2 p=dir.xz/max(.015,dir.y+.04)*1.8;
    float f=fb(p)+.21*fb(p*6.);
    float clouds=smoothstep(.57,.84,f)*smoothstep(.0,.13,h);
    col=mix(col,vec3(.99,.985,.965)+.15*pow(d,8.),clouds*.86);
    col+=vec3(1.,.86,.64)*(.5*pow(d,170.)+.95*pow(d,2400.));
    gl_FragColor=vec4(col,1.);
  }`
const landFrag=common+`
  varying vec3 nor;
  varying float occ, lakeDepth;
  #ifdef WATER
  uniform float seconds;

  // Shared lake and river surface. The mipmapped wind field filters out
  // fine waves at a distance without a second water mesh or reflection pass.
  vec3 waterColor(vec3 dir,float dist,float depth,float stream){
    vec2 uv=pos.xz;
    float fetch=n(uv*.008+seconds*vec2(.014,.007));
    float chop=n(uv*vec2(.18,-.067)+seconds*vec2(.12,.13))-.5;
    vec2 wind=uv+vec2(.14,-.17)*uv.yx;
    float wave=n(wind*vec2(.126,.51)+seconds*vec2(.21,-.37+.82*stream))-.5;
    if(details>.5&&dist<900.)
      wave+=(1.-smoothstep(100.,900.,dist))*.32*(n(uv*vec2(.51,2.4)-seconds*.57)-.5);
    float gust=(.57+.76*fetch)*(1.-smoothstep(430.,2450.,dist));
    vec3 normal=normalize(vec3(.054*chop*gust,1.,.092*wave*gust));
    vec3 ray=reflect(dir,normal);
    // The valley walls rise to either side of the pass.
    float ridge=n(ray.xz*9.+uv*.0006);
    float skyline=.19+.36*abs(ray.x)+.16*ridge;
    float sky=smoothstep(skyline-.055,skyline+.055,ray.y);
    vec3 peaks=mix(vec3(.11,.205,.226),vec3(.39,.50,.58),.56*ridge+.4*ray.y);
    vec3 reflection=mix(peaks,horizon(ray),sky);
    float fresnel=.23+.62*pow(1.-abs(dir.y),3.);
    vec3 deep=vec3(.038,.244,.315)+fetch*vec3(.02,.069,.076);
    vec3 shoal=mix(vec3(.38,.614,.54),vec3(.08,.47,.46),smoothstep(.0,7.,depth));
    vec3 water=mix(shoal,deep,smoothstep(5.,40.,depth*(.72+.57*fetch)));
    float glint=pow(max(0.,dot(ray,sunlight)),180.);
    return mix(water,reflection,fresnel)+.08*(wave+.43*chop)*gust+vec3(.62,.54,.39)*glint;
  }
  #endif
  uniform sampler2D shadeMap;
  void main(){
    vec3 ray=pos-cameraPosition;
    float dist=length(ray);
    vec3 dir=ray/dist;
    vec3 face=normalize(cross(dFdx(pos),dFdy(pos)));
    vec3 norm=normalize(mix(nor,face,.24));
    #ifdef WATER
    // At grazing angles a pixel can cover metres of shoreline. Give the
    // clipped triangles a common wet edge about one pixel wide on either side.
    float footprint=max(.00001,fwidth(lakeDepth));
    float bankBlend=1.-smoothstep(0.,1.35,abs(lakeDepth)/footprint);
    vec3 haze=mix(vec3(.41,.545,.46),vec3(.638,.771,.846),1.-exp(-dist*.000245));
    bool valley=pos.z< -2830.&&abs(pos.x)<510.&&pos.y<12.;
    float river=0.,edge=0.;
    if(valley){
      river=abs(pos.x+193.5+43.*sin(pos.z*.011)+12.*sin(pos.z*.022));
      edge=11.+smoothstep(3710.,4220.,-pos.z)*36.*(1.-smoothstep(5030.,5630.,-pos.z))-2.6*sin(.041*pos.z);
    }
    float flow=smoothstep(1.,11.,edge-river);
    bankBlend*=1.-flow;
    if(lakeDepth>0.){
      float mouth=flow*(1.-smoothstep(0.,13.,lakeDepth));
      vec3 water=waterColor(dir,dist,mix(lakeDepth,(edge-river)*.5,mouth),mouth);
      water+=.055*(1.-flow)*(1.-smoothstep(0.,1.3+footprint,lakeDepth));
      gl_FragColor=vec4(mix(mix(water,vec3(.638,.771,.846),1.-exp(-dist*.000245)),haze,bankBlend),1.);
      return;
    }
    #endif
    vec2 p=pos.xz+pos.y*vec2(.38,.94);
    float m=fb(p*.053), b=n(p*.006);
    float patches=n(p*.35);
    float steep=1.-clamp(norm.y,0.,1.);
    float snow=smoothstep(1690.,1950.,pos.y+420.*m+165.*b-425.*steep-214.);
    float stone=smoothstep(.12,.31,steep+.31*m-.15);
    float grass=smoothstep(.05,.79,b-.15*m);
    vec3 meadow=mix(vec3(.58,.52,.256),vec3(.245,.372,.16),grass);
    meadow=mix(meadow,vec3(.50,.53,.26),.64*smoothstep(1080.,1500.,pos.y));
    meadow=mix(meadow,vec3(.225,.318,.188),.62*(1.-smoothstep(1020.,1450.,pos.y))*smoothstep(100.,390.,pos.y));
    vec3 rock=mix(vec3(.195,.22,.262),vec3(.68,.625,.56),m);
    rock+=.115*(fb(pos.xz*.19+vec2(pos.y*1.1,pos.y*.04))-.5);
    rock+=.115*(patches-.5);
    float launch=(1.-smoothstep(9.,19.,length(vec2(pos.x,pos.z-10.))))*smoothstep(1642.,1649.,pos.y);
    vec3 col=mix(meadow,rock,max(stone,launch*.9));
    if(dist<950.){
      float veins=fb(vec2(pos.x*.29+pos.z*.11,pos.y*.91+pos.x*.19+pos.z*.076+m*3.));
      veins=mix(fb(p*.17),veins,max(.05,stone));
      float gravel=n(p*5.2);
      col*=1.+(1.-smoothstep(260.,950.,dist))*(.32*(gravel-.5)+.78*(veins-.5));
      if(dist<95.){
        float grit=fb(p*18.);
        col*=1.+(1.-smoothstep(18.,95.,dist))*((grit-.5)*.88+(n(p*57.)-.5)*.23*details);
      }
    }
    col*=.68+.54*m+.17*patches;
    col=mix(col,vec3(.89,.926,.966)*(.93+.14*patches),snow);
    float light=max(0.,dot(norm,sunlight));
    vec3 shade=vec3(.48,.61,.8)*(.73+.32*norm.y)+vec3(1.25,1.055,.74)*light*occ;
    shade*=.72+.28*occ;
    col*=shade;
    float cloudShadow= smoothstep(.16,.68,b+.13*m);
    col*=.84+.16*cloudShadow;
    if(pos.y<1450.&&abs(pos.x)<1200.&&pos.z<0.&&pos.z>-6400.){
      col*=texture2D(shadeMap,vec2(pos.x/2400.+.5,-pos.z/6400.)).r;
    }
    #ifdef WATER
    if(valley){
      // Keep the 50% waterline aligned with isWater even as texture LOD changes.
      float path=abs(pos.x-151.-57.*sin(pos.z*.008)-24.*sin(pos.z*.016));
      col=mix(col,vec3(.59,.51,.36)*(.68+m*.5),.72*(1.-smoothstep(1.8,3.8,path)));
      float beach=smoothstep(4120.,4390.,-pos.z)*(1.-smoothstep(4920.,5300.,-pos.z));
      float gravel=1.-smoothstep(1.,3.7,-lakeDepth+1.9*(b-.5));
      col=mix(col,vec3(.52,.468,.362)*(.64+.46*m+.28*patches),beach*gravel);
      col=mix(col,vec3(.63,.64,.58)*(.76+m*.34),1.-smoothstep(edge,edge+2.+4.*m,river+3.*(b-.5)));
      float aa=max(1.,fwidth(river-edge));
      if(river<edge+aa){
        vec3 current=waterColor(dir,dist,max(0.,edge-river)*.50,1.);
        col=mix(col,current,1.-smoothstep(-aa,aa,river-edge+1.));
      }
    }
    #endif
    float depth=dist*.000177+max(0.,1100.-pos.y)*.000067;
    vec3 mist=mix(vec3(.41,.609,.76),horizon(dir),smoothstep(400.,8500.,dist));
    col=mix(col,mist,1.-exp(-depth));
    col+=vec3(.18,.108,.042)*pow(max(0.,dot(dir,sunlight)),6.);
    #ifdef WATER
    col=mix(col,haze,bankBlend);
    #endif
    gl_FragColor=vec4(col,1.);
  }`

// A second draw range references the same terrain vertices on Low. Retain
// every tile boundary point and any midpoint that describes a ridge. Adjacent
// triangles therefore always agree on their shared edge, even at mixed LODs.
function reducedGrid(idx:number[],pts:number[],w:number,h:number,tolerance:number){
  const width=(w-1)&~1,height=(h-1)&~1
  function split(a:number,b:number){
    const m=(a+b)/2
    // The grid spacing changes across the pass. Keep those transitions.
    return pts[3*a]+pts[3*b]!==2*pts[3*m]||pts[3*a+2]+pts[3*b+2]!==2*pts[3*m+2]||
      Math.abs(pts[3*a+1]+pts[3*b+1]-2*pts[3*m+1])>2*tolerance
  }
  function half(a:number,b:number,c:number,ab:boolean,ac:boolean){
    const m=(b+c)/2,t=(a+b)/2,l=(a+c)/2
    if(ab&&ac){
      idx.push(a,t,l,t,m,l,t,b,m,l,m,c)
      return
    }
    if(ab)idx.push(a,t,m,t,b,m)
    else idx.push(a,b,m)
    if(ac)idx.push(a,m,l,l,m,c)
    else idx.push(a,m,c)
  }
  for(let j=0;j<height;j+=2)for(let i=0;i<width;i+=2){
    const a=j*w+i,b=a+2,c=a+2*w,d=c+2
    const top=!j||split(a,b),left=!i||split(a,c)
    const bottom=j+2===height||split(c,d),right=i+2===width||split(b,d)
    if(!top&&!left&&!bottom&&!right&&!split(b,c))idx.push(a,b,c,c,b,d)
    else {
      half(a,b,c,top,left)
      half(d,c,b,bottom,right)
    }
  }
  // The last tile in a row or column can have an odd number of cells.
  for(let j=0;j<h-1;j++)for(let i=j<height?width:0;i<w-1;i++){
    const a=j*w+i
    idx.push(a,a+1,a+w,a+w,a+1,a+w+1)
  }
}

export function environment(scene:T.Scene){
  scene.background=new T.Color(0xc9dfea)
  scene.fog=new T.FogExp2(0x9ebcd4,.00032)
  const uniforms={grain:{value:randomMap()},sunlight:{value:sun},details:{value:1},shadeMap:{value:forestShade()},seconds:{value:0}}
  const sky=new T.Mesh(new T.SphereGeometry(20100,32,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 pos;void main(){pos=position+cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:skyFrag
  }))
  sky.frustumCulled=false;sky.renderOrder=3;scene.add(sky)
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader:`attribute vec4 lighting;varying float occ,lakeDepth;varying vec3 pos,nor;
    void main(){occ=lighting.w;pos=position;lakeDepth=${lakeLevel.toFixed(1)}-pos.y;pos.y=max(pos.y,${lakeLevel.toFixed(1)});nor=lighting.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:landFrag
  })
  // Keep the water program off the mountain tiles. Both programs use
  // the same buffers and uniforms, with one draw per visible tile.
  const wet=new T.ShaderMaterial({uniforms,vertexShader:mat.vertexShader,
    fragmentShader:landFrag,defines:{WATER:1}})
  const norms=new Float32Array(nx*nz*3),light=new Float32Array(nx*nz)
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=Math.max(0,i-1),b=Math.min(nx-1,i+1),c=Math.max(0,j-1),d=Math.min(nz-1,j+1)
    const k=j*nx+i,h=heights[k]
    const dx=(heights[j*nx+b]-heights[j*nx+a])/(east[b]-east[a])
    const dz=(heights[d*nx+i]-heights[c*nx+i])/(north[d]-north[c])
    const len=Math.hypot(dx,dz,1)
    norms[3*k]=-dx/len;norms[3*k+1]=1/len;norms[3*k+2]=dz/len
    let l=1
    for(let s=2;s<=48 && i+s<nx && j+s<nz;s*=2){
      const dist=Math.hypot(east[i+s]-east[i],north[j+s]-north[j])
      l=Math.min(l,1-smooth(.39,.91,(heights[(j+s)*nx+i+s]-h)/dist))
    }
    light[k]=l
  }
  const span=90
  const tiles:{tile:T.Mesh,full:number,scenery:boolean}[]=[]
  for(let z=0;z<nz-1;z+=span)for(let x=0;x<nx-1;x+=span){
    const w=Math.min(nx-x,span+1),h=Math.min(nz-z,span+1)
    const pts:number[]=[],ns:number[]=[],lx:number[]=[],idx:number[]=[]
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const n=(j+z)*nx+i+x
      pts.push(east[x+i],heights[n],-north[z+j])
      ns.push(norms[n*3],norms[n*3+1],norms[n*3+2]);lx.push(light[n])
    }
    // Clip the original triangles at lake level before flattening submerged
    // vertices in the shader. Both sides share one edge, never a depth layer.
    const intersections=new Map<number,number>()
    function crossing(a:number,b:number){
      if(a>b)[a,b]=[b,a]
      const key=a*w*h+b,known=intersections.get(key)
      if(known!==undefined)return known
      const t=(lakeLevel-pts[3*a+1])/(pts[3*b+1]-pts[3*a+1]),id=lx.length
      for(let i=0;i<3;i++){
        pts.push(i===1?lakeLevel:mix(pts[a*3+i],pts[b*3+i],t))
        ns.push(mix(ns[a*3+i],ns[b*3+i],t))
      }
      lx.push(mix(lx[a],lx[b],t))
      intersections.set(key,id)
      return id
    }
    function triangle(a:number,b:number,c:number){
      const u=pts[a*3+1]<lakeLevel,v=pts[b*3+1]<lakeLevel,r=pts[c*3+1]<lakeLevel
      if(u===v&&v===r){idx.push(a,b,c);return}
      if(u===v)[a,b,c]=[c,a,b]
      else if(u===r)[a,b,c]=[b,c,a]
      const ab=crossing(a,b),ac=crossing(a,c)
      idx.push(a,ab,ac, ab,b,c, ab,c,ac)
    }
    for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
      const k=j*w+i
      triangle(k,k+1,k+w);triangle(k+1,k+w+1,k+w)
    }
    // Only the unreachable backdrop can drop all interior midpoints.
    // Keep shoreline tiles at full detail so the lake edge never moves.
    const scenery=east[x+w-1]<-1200||east[x]>1200||north[z]>6900||north[z+h-1]<-1000
    const full=idx.length
    if(!intersections.size)reducedGrid(idx,pts,w,h,scenery?Infinity:2)
    const geo=new T.BufferGeometry()
    geo.setDrawRange(0,full)
    geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    // The normal and exposure all fit in [-1,1]. Pack them together
    // after shoreline clipping to halve lighting attribute bandwidth.
    const lighting=new Int16Array(lx.length*4)
    for(let i=0;i<lx.length;i++){
      lighting[4*i]=Math.round(32767*ns[3*i])
      lighting[4*i+1]=Math.round(32767*ns[3*i+1])
      lighting[4*i+2]=Math.round(32767*ns[3*i+2])
      lighting[4*i+3]=Math.round(32767*lx[i])
    }
    geo.setAttribute('lighting',new T.BufferAttribute(lighting,4,true))
    geo.computeBoundingSphere()
    geo.computeBoundingBox()
    // The vertex shader lifts submerged vertices to the surface.
    const bounds=geo.boundingBox!
    if(bounds.min.y<lakeLevel){
      bounds.min.y=lakeLevel
      bounds.max.y=Math.max(lakeLevel,bounds.max.y)
      bounds.getBoundingSphere(geo.boundingSphere!)
    }
    const waterside=bounds.min.y<=lakeLevel||
      (bounds.min.y<12&&bounds.min.z< -2830&&bounds.min.x<510&&bounds.max.x> -510)
    const tile=new T.Mesh(geo,waterside?wet:mat)
    tile.matrixAutoUpdate=false
    tiles.push({tile,full,scenery})
    scene.add(tile)
  }
  const forest=treesGeometry(scene,trees)
  // The irregular terrain grid makes several tiles long and narrow. Their
  // enclosing spheres can overlap the view even when the entire tile is
  // behind the camera. Test the tighter boxes before Three builds its list.
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  scene.onBeforeRender=(_renderer,_scene,camera)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip)
    for(const {tile,full,scenery} of tiles){
      const geo=tile.geometry,box=geo.boundingBox!,count=geo.index!.count
      tile.visible=frustum.intersectsBox(box)
      if(!tile.visible||count===full)continue
      const quality=uniforms.details.value
      const coarse=(quality===0&&(scenery||
        box.distanceToPoint(camera.position)>(geo.drawRange.start?1050:1200)))||
        (quality===1&&scenery&&box.distanceToPoint(camera.position)>3600)
      geo.setDrawRange(coarse?full:0,coarse?count-full:full)
    }
    forest(camera.position,uniforms.details.value,frustum)
  }
  const hemi=new T.HemisphereLight(0xdbedff,0xdac6ae,1.65)
  const key=new T.DirectionalLight(0xffe6be,2.52)
  key.position.copy(sun).multiplyScalar(44)
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:90})
  key.shadow.mapSize.set(2048,2048)
  key.shadow.normalBias=.018;key.shadow.bias=-.00015
  const rim=new T.DirectionalLight(0xfff0db,.83);rim.position.set(-5,6,3)
  scene.add(key,key.target,rim,hemi)
  return (_cam:T.Camera,quality:number,onDeck:boolean,seconds=0)=>{
    uniforms.seconds.value=seconds
    if(onDeck){
      key.target.position.set(0,1649,9)
      key.position.copy(key.target.position).addScaledVector(sun,44)
    }
    uniforms.details.value=quality
  }
}
