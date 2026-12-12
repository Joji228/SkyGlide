import {arch} from './arch'
import {dolomites,olympus,launchHeight,bends} from './course.ts'
import {weather} from './conditions'
import * as T from 'three'
import {meadows} from './landing'
import {east,north,nx,nz,heights,rng,trees,mix,smooth,lakeLevel,gorge} from './land.ts'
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
  const width=1536,height=4096,data=new Uint8Array(width*height).fill(255)
  const c=Math.cos(.64),s=Math.sin(.64)
  for(const t of trees){
    const cx=(t.x/2400+.5)*width-t.h*.24,cy=t.z/18000*height-t.h*.063
    const a=t.h*.39,b=t.h*.102
    const x0=Math.max(0,Math.floor(cx-a)),x1=Math.min(width,Math.ceil(cx+a))
    const y0=Math.max(0,Math.floor(cy-a)),y1=Math.min(height,Math.ceil(cy+a))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x+.5-cx,dy=(y+.5-cy)*18000/6400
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

// Bake only the current valley's bends into the terrain shader. Kestrel's
// gravel track stays in the pass down to the near shore of Glacier Lake.
const valley=olympus?gorge:[gorge[0],...bends.filter(b=>b.z<(dolomites?15000:11000))]
const common=`
  const bool greece=${olympus};
  const bool italy=${dolomites};
  uniform float seconds;
  uniform vec3 skyState;
  const float summit=${launchHeight.toFixed(1)};
  float valleyX(float d){
    float shift=0.;
    ${valley.slice(1).map((b,i)=>`shift+=(${b.x-valley[i].x}.0)*smoothstep(${valley[i].z}.0,${b.z}.0,d);`).join('\n    ')}
    return shift;
  }
  float gorge(float d){
    return valleyX(d)+48.*sin(d*.0042)+18.*sin(d*.012)-391.*smoothstep(5850.,6980.,d);}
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
    return mix(vec3(.79,.871,.91),vec3(1.,.693,.49),skyState.y)+glow*vec3(.29,.145,.05);
  }
`
const skyFrag=common+`
  void main(){
    vec3 dir=normalize(pos-cameraPosition);
    float d=max(0.,dot(dir,sunlight)),h=max(0.,dir.y);
    vec3 col=mix(horizon(dir),greece?vec3(.085,.365,.64):vec3(.14,.41,.69),1.-exp(-h*3.1));
    col+=vec3(.43,.29,.15)*pow(d,15.);
    vec2 p=dir.xz/max(.015,dir.y+.04)*1.8-seconds*vec2(skyState.z,-.009);
    float f=fb(p)+.21*fb(p*6.);
    float clouds=smoothstep(.57,.84,f+.145*skyState.x)*smoothstep(.0,.13,h);
    col=mix(col,vec3(.99,.985,.965)+.15*pow(d,8.),clouds*.86);
    col+=vec3(1.,.86,.64)*(.5*pow(d,170.)+.95*pow(d,2400.));
    col=mix(col,vec3(.69,.75,.81),skyState.x*.32);
    gl_FragColor=vec4(col,1.);
  }`
const landFrag=common+`
  varying vec3 nor;
  varying float occ, lakeDepth;
  #ifdef WATER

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
    float skyline=greece&&pos.z< -16000.?.025:.19+.36*abs(ray.x)+.16*ridge;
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
    float d=-pos.z;
    #ifdef WATER
    // At grazing angles a pixel can cover metres of shoreline. Give the
    // clipped triangles a common wet edge about one pixel wide on either side.
    float footprint=max(.00001,fwidth(lakeDepth));
    float bankBlend=1.-smoothstep(0.,1.35,abs(lakeDepth)/footprint);
    float airDepth=dist*(.000245+.00042*skyState.x);
    vec3 haze=mix(vec3(.41,.545,.46),vec3(.638,.771,.846),1.-exp(-airDepth));
    float local=(d-2300.)*.5;
    bool valley=greece?d>3090.&&abs(pos.x)<610.:d>7050.&&abs(pos.x)<810.&&pos.y<12.;
    float river=0.,edge=0.;
    if(valley){
      if(greece){
        river=abs(pos.x-gorge(d));
        edge=10.+3.*sin(d*.012);
      }else{
        river=abs(pos.x-3.*(-193.5+43.*sin(local*.011)+12.*sin(local*.022)));
        edge=1.+1.65*(10.+smoothstep(3710.,4220.,local)*36.*(1.-smoothstep(5030.,5630.,local))+2.6*sin(.041*local));
      }
    }
    float flow=smoothstep(1.,11.,edge-river);
    bankBlend*=1.-flow;
    if(lakeDepth>0.){
      float mouth=flow*(1.-smoothstep(0.,13.,lakeDepth));
      vec3 water=waterColor(dir,dist,mix(lakeDepth,(edge-river)*.5,mouth),mouth);
      water+=.055*(1.-flow)*(1.-smoothstep(0.,1.3+footprint,lakeDepth));
      gl_FragColor=vec4(mix(mix(water,(greece&&d>16000.?horizon(dir):vec3(.638,.771,.846)),1.-exp(-airDepth)),haze,bankBlend),1.);
      return;
    }
    #endif
    vec2 p=pos.xz+pos.y*vec2(.38,.94);
    float m=fb(p*.053), b=n(p*.006);
    float patches=n(p*.35);
    float steep=1.-clamp(norm.y,0.,1.);
    float snow=smoothstep(40.,300.,pos.y-summit+420.*m+165.*b-425.*steep-214.);
    float stone=smoothstep(.12,.31,steep+.31*m-.15);
    float grass=smoothstep(.05,.79,b-.15*m);
    vec3 meadow=mix(vec3(.58,.52,.256),vec3(.245,.372,.16),grass);
    meadow=mix(meadow,vec3(.50,.53,.26),.64*smoothstep(1080.,1500.,pos.y));
    meadow=mix(meadow,vec3(.225,.318,.188),.62*(1.-smoothstep(1020.,1450.,pos.y))*smoothstep(100.,390.,pos.y));
    vec3 rock=mix(vec3(.195,.22,.262),vec3(.68,.625,.56),m);
    rock+=.115*(fb(pos.xz*.19+vec2(pos.y*1.1,pos.y*.04))-.5);
    rock+=.115*(patches-.5);
    if(italy){
      float layer=n(vec2(pos.x*.003+pos.z*.004,.10*pos.y+pos.x*.014+m*.79));
      rock=mix(vec3(.49,.285,.23),vec3(.97,.801,.635),m)+.19*(layer-.5);
      snow*=.14;
      stone=max(stone,smoothstep(2320.,2850.,pos.y+m*120.));
      meadow=mix(meadow,vec3(.18,.37,.135),.58*b);
      if(d>11800.&&pos.y<25.){
        float rows=abs(fract((pos.x+.21*d)/11.)-.5);
        float coverage=smoothstep(11900.,12700.,d)*(1.-smoothstep(4.,20.,pos.y));
        float filterWidth=min(.22,dist*.00019);
        meadow*=1.-.32*coverage*(1.-smoothstep(.17-filterWidth,.24+filterWidth,rows));
      }
    }
    if(greece){
      // Sun-bleached limestone and bands of darker conifers below the treeline.
      snow*=.07;
      float stripes=n(vec2(p.x*.014,pos.y*.18+pos.x*.042+pos.z*.019+3.*m));
      rock=mix(vec3(.29,.276,.265),vec3(.83,.78,.70),m)+.14*(stripes-.5);
      stone=max(stone,smoothstep(2120.,2610.,pos.y+180.*m));
      meadow=mix(meadow,vec3(.155,.265,.133),.72*smoothstep(160.,630.,pos.y)*(1.-smoothstep(1800.,2270.,pos.y)));
      if(d>6400.){
        vec2 plot=vec2(pos.x-.26*d,d+.26*pos.x)*vec2(.012,.006);
        plot+=vec2(n(pos.xz*.002),n(pos.zx*.0016))*1.6;
        plot.x+=n(vec2(floor(plot.y)+.5,.5))*7.;
        float field=n(floor(plot)+.5);
        vec2 border=abs(fract(plot)-.5);
        vec3 crops=mix(vec3(.205,.325,.167),vec3(.75,.59,.292),field);
        crops*=1.-.24*smoothstep(.45,.5,max(border.x,border.y));
        float farms=(1.-smoothstep(15.,70.,pos.y))*(1.-smoothstep(1600.,4200.,abs(pos.x)));
        farms*=smoothstep(6800.,8250.,d)*(1.-smoothstep(16300.,17500.,d));
        meadow=mix(meadow,crops,.69*farms*smoothstep(.04,.44,n(pos.xz*.0021)));
        float road=abs(pos.x-335.-220.*sin(d*.0015)-42.*sin(d*.007));
        meadow=mix(meadow,vec3(.69,.64,.53),.85*farms*(1.-smoothstep(4.,8.,road)));
        meadow=mix(meadow,vec3(.81,.727,.546),smoothstep(17130.,17860.,d)*(1.-smoothstep(4.,10.,pos.y)));
      }
    }
    float launch=(1.-smoothstep(9.,19.,length(vec2(pos.x,pos.z-10.))))*smoothstep(-8.,-1.,pos.y-summit);
    vec3 col=mix(meadow,rock,max(stone,launch*.9));
    // The E4 path traverses the upper ridge in switchbacks, passes the
    // refuge and follows the bends of the Enipeas toward Litochoro.
    if(greece&&d>0.&&d<7900.&&abs(pos.x)<690.){
      float switchback=abs(fract(d/240.)-.5)-.25;
      float ridge=(155.+58.*sin(d*.006)+switchback*205.)*smoothstep(0.,260.,d);
      float trail=mix(ridge,gorge(d)+64.*sin(.0049*d)+18.*sin(.019*d),smoothstep(2530.,3050.,d));
      float path=abs(pos.x-trail);
      float aa=max(.8,dist*.0012);
      col=mix(col,vec3(.835,.73,.533),.81*(1.-smoothstep(1.7-aa,1.7+aa,path))*min(1.,4./aa));
    }
    if(!greece&&d>2100.&&d<(italy?15000.:10600.)&&abs(pos.x)<390.){
      float track=valleyX(d)+24.*sin(d*.008)+8.*sin(d*.022);
      float path=abs(pos.x-track);
      float clearing=smoothstep(2100.,2610.,d)*(1.-smoothstep(10200.,10600.,d-(italy?4400.:0.)));
      clearing*=smoothstep(.51,.89,norm.y);
      float verge=1.-smoothstep(10.,49.+37.*b,path+14.*(m-.5));
      col=mix(col,vec3(.62,.60,.325)*(.79+.44*m),.69*clearing*verge);
      float aa=max(.85,dist*.0017);
      float width=3.7+1.6*m;
      float gravel=(1.-smoothstep(width-aa,width+aa,path))*min(1.,width/aa);
      col=mix(col,vec3(.82,.745,.594)*(.86+.27*patches),clearing*gravel);
    }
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
    col*=mix(vec3(1.),vec3(1.17,.85,.66),skyState.y*(.38+.62*light));
    float cloudShadow= smoothstep(.16,.68,b+.13*m);
    col*=.84+.16*cloudShadow;
    if(pos.y<summit-220.&&abs(pos.x)<1200.&&pos.z<0.&&pos.z>-18000.){
      col*=texture2D(shadeMap,vec2(pos.x/2400.+.5,d/18000.)).r;
    }
    #ifdef WATER
    if(valley){
      // Keep the 50% waterline aligned with isWater even as texture LOD changes.
      float beach=greece?0.:smoothstep(4120.,4390.,local)*(1.-smoothstep(4920.,5300.,local));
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
    // Paint the mown field and fabric cross directly on the terrain.
    // The marker follows every triangle, including at low detail.
    if(d>7300.&&d<15200.&&pos.y<18.&&dist<1200.){
      vec2 field=vec2(100.);
      ${meadows.map(({x,z})=>'if(abs(d-'+z+'.)<58.)field=vec2(pos.x,d)-vec2('+x+'.,'+z+'.);').join('\n      ')}
      if(max(abs(field.x),abs(field.y))<58.){
        float fade=1.-smoothstep(800.,1200.,dist);
        float grassEdge=max(abs(field.x),abs(field.y)*.86);
        float rows=.035*sin(field.x*1.6);
        vec3 cut=vec3(.29,.46,.17)*(.87+.25*m+rows);
        col=mix(col,cut,.63*fade*(1.-smoothstep(39.,46.,grassEdge+b*3.)));
        vec2 crossUV=abs(vec2(field.x+field.y,field.x-field.y))*.7071;
        float border=max(min(crossUV.x,crossUV.y)-1.75,max(crossUV.x,crossUV.y)-10.);
        float aa=clamp(dist*.001,.028,.95);
        vec3 edge=mix(vec3(.94,.16,.026),vec3(.995,.99,.91),1.-smoothstep(-aa,aa,border));
        edge*=.83+.14*m+.03*sin(field.x*6.)*sin(field.y*4.);
        col=mix(col,edge,fade*(1.-smoothstep(.85-aa,.85+aa,border)));
      }
    }
    // Local haze separates overlapping cliffs in the tight turns.
    float valleyMist=smoothstep(2300.,3100.,d)*(1.-smoothstep(10200.,13800.,d));
    float depth=dist*.000177+max(0.,1100.-pos.y)*.000067+.30*valleyMist*smoothstep(60.,980.,dist);
    depth+=skyState.x*dist*(.00032+.00053*(1.-smoothstep(170.,2110.,pos.y)));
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

function stoneBridge(scene:T.Scene,material:T.ShaderMaterial){
  const vertices:number[]=[],index:number[]=[]
  // Four faces with strata running along the bottom of the lintel.
  arch.forEach(({x,top,bottom,z,depth},i)=>{
    for(let j=0;j<20;j++){
      const v=j<9?j/8:j<10?1:j<19?(18-j)/8:0
      vertices.push(x,bottom+(top-bottom)*v,-z+(j<9?depth:j===9||j===19?0:-depth))
      if(i){
        const a=i*20+j,b=i*20+(j+1)%20
        index.push(a-20,a,b,b,b-20,a-20)
      }
    }
  })
  for(const start of [0,(arch.length-1)*20])for(let i=0;i<8;i++){
    const a=start+i,b=start+18-i
    index.push(a,a+1,b,b,a+1,b-1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(index);geo.computeVertexNormals()
  const lighting:number[]=[],normals=geo.getAttribute('normal')
  for(let i=0;i<normals.count;i++){
    lighting.push(normals.getX(i),normals.getY(i),normals.getZ(i),.84)
  }
  geo.setAttribute('lighting',new T.Float32BufferAttribute(lighting,4))
  const rock=new T.Mesh(geo,material)
  scene.add(rock)
  return rock
}

export function environment(scene:T.Scene){
  scene.background=new T.Color(0xc9dfea)
  const fog=scene.fog=new T.FogExp2(0x9ebcd4,.00032)
  const uniforms={grain:{value:randomMap()},sunlight:{value:sun},details:{value:1},shadeMap:{value:forestShade()},seconds:{value:0},skyState:{value:new T.Vector3()}}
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
  stoneBridge(scene,new T.ShaderMaterial({uniforms,vertexShader:mat.vertexShader,
    fragmentShader:landFrag,side:T.DoubleSide}))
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
    const scenery=east[x+w-1]<-1200||east[x]>1200||north[z]>18100||north[z+h-1]<-1000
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
      (olympus?bounds.min.z< -3090&&bounds.min.x<610&&bounds.max.x> -610:
        bounds.min.y<12&&bounds.min.z< -7050&&bounds.min.x<810&&bounds.max.x> -810)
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
  return (_cam:T.Camera,quality:number,onDeck:boolean,seconds=0,forecast=0)=>{
    const w=weather[forecast]
    uniforms.skyState.value.set(w.fog,w.warm,.007+.013*w.cross)
    fog.density=.00032+w.fog*.00056
    key.intensity=2.52-w.fog*.78
    key.color.set(w.warm>.5?0xffbe87:0xffe6be)
    uniforms.seconds.value=seconds
    if(onDeck){
      key.target.position.set(0,launchHeight-1,9)
      key.position.copy(key.target.position).addScaledVector(sun,44)
    }
    uniforms.details.value=quality
  }
}
