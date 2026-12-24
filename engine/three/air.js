// The sky with weather in it, what it lights, the sea that mirrors it and the floor. The same air as the train film's.
export const HASH = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}\n`;
export const FULL = 'const vec2 P[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));';
const NZ = 128;
/** Noise in a cube, made once: the clouds, the waves and the grain of everything come out of it. */
export function noise(K) {
    const { gl } = K, D = gl.TEXTURE_3D, t = gl.createTexture(); gl.bindTexture(D, t); gl.texStorage3D(D, 6, gl.RGBA8, NZ, NZ, NZ); gl.texParameteri(D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(D, k, gl.REPEAT);
    const p = K.prog(`${FULL}out vec2 q;void main(){q=P[gl_VertexID]*.5+.5;gl_Position=vec4(P[gl_VertexID],0,1);}`, `in vec2 q;uniform float z;out vec4 o;
     vec3 r3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
     float worley(vec3 p,float f){p*=f;vec3 i=floor(p),u=fract(p);float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int w=-1;w<2;w++){vec3 g=vec3(x,y,w),c=g+r3(mod(i+g,f))-u;d=min(d,dot(c,c));}return 1.-min(1.,sqrt(d));}
     float perlin(vec3 p,float f){p*=f;vec3 i=floor(p),u=fract(p),w=u*u*u*(u*(u*6.-15.)+10.);float r[8];for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2);r[k]=dot(normalize(r3(mod(i+c,f))*2.-1.),u-c);}return mix(mix(mix(r[0],r[1],w.x),mix(r[2],r[3],w.x),w.y),mix(mix(r[4],r[5],w.x),mix(r[6],r[7],w.x),w.y),w.z);}
     void main(){vec3 p=vec3(q,z);float pf=0.,a=1.;for(float f=4.;f<40.;f*=2.){pf+=perlin(p,f)*a;a*=.55;}pf=clamp(pf*.75+.5,0.,1.);
      float w1=worley(p,4.)*.6+worley(p,8.)*.27+worley(p,16.)*.13,w2=worley(p,8.)*.6+worley(p,16.)*.27+worley(p,32.)*.13,w3=worley(p,16.)*.65+worley(p,32.)*.35;o=vec4(pf,w1,w2,w3);}`, 'noise');
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, NZ, NZ); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); K.use(p);
    for (let i = 0; i < NZ; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); K.put(p, { z: (i + 0.5) / NZ }); K.bare(3); } gl.bindTexture(D, t); gl.generateMipmap(D); gl.deleteFramebuffer(f); gl.deleteProgram(p.p); return { t };
}

/* ── light scattered once in a round atmosphere, which is where dusk gets its colours ── */
const AIR = `const float RE=6360e3,RA=6430e3;const vec3 BR=vec3(5.8,13.5,33.1)*1e-6,BO=vec3(.65,1.88,.085)*1e-6;uniform float mie;
 float top(vec3 p,vec3 d){float b=dot(p,d),c=dot(p,p)-RA*RA;return -b+sqrt(max(0.,b*b-c));}
 vec3 dens(float h){return vec3(exp(-h/8e3),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
 vec3 ext(vec3 q){return BR*q.x+vec3(4.4e-6*mie)*q.y+BO*q.z;}
 vec3 sunThrough(vec3 p,vec3 s){float b=dot(p,s),c=dot(p,p)-RE*RE,dd=b*b-c;float edge=1.;if(b<0.){float low=sqrt(max(0.,dot(p,p)-b*b))-RE;edge=smoothstep(-2500.,1500.,low);}if(edge<=0.)return vec3(0.);float L=top(p,s),dt=L/10.;vec3 q=vec3(0.);for(int i=0;i<10;i++){float h=length(p+s*dt*(float(i)+.5))-RE;q+=dens(max(0.,h))*dt;}return exp(-ext(q))*edge;}
 vec3 scatter(vec3 d,vec3 s,out vec3 T){vec3 p=vec3(0,RE+60.,0);float L=min(top(p,d),420e3),mu=dot(d,s),pr=.0597*(1.+mu*mu),g=.78,pm=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));vec3 q=vec3(0.),r=vec3(0.),m=vec3(0.);float t0=0.;
  for(int i=0;i<26;i++){float t1=L*pow(float(i+1)/26.,2.2),dt=t1-t0;vec3 x=p+d*(t0+dt*.5);float h=max(0.,length(x)-RE);vec3 e=dens(h);q+=e*dt*.5;vec3 a=exp(-ext(q))*sunThrough(x,s);r+=a*e.x*dt;m+=a*e.y*dt;q+=e*dt*.5;t0=t1;}T=exp(-ext(q));return (r*BR*(pr+.045)+m*4e-6*mie*(pm+.03))*22.;}`;
export const PANO = [`${FULL}${AIR}uniform vec3 sun;out vec2 q;flat out vec3 S0,S1,S2,AT,AH;void main(){q=P[gl_VertexID]*.5+.5;gl_Position=vec4(P[gl_VertexID],0,1);S0=sunThrough(vec3(0,RE+900.,0),sun);S1=sunThrough(vec3(0,RE+2600.,0),sun);S2=sunThrough(vec3(0,RE+5200.,0),sun);vec3 T;AT=scatter(normalize(vec3(.1,1.,.1)),sun,T);vec3 f=normalize(vec3(sun.x,0.,sun.z)+1e-4);AH=(scatter(normalize(f+vec3(0,.12,0)),sun,T)+scatter(normalize(-f+vec3(0,.12,0)),sun,T)+scatter(normalize(vec3(f.z,.12,-f.x)),sun,T))/3.;}`,
`${AIR}${HASH}in vec2 q;flat in vec3 S0,S1,S2,AT,AH;uniform vec3 sun;uniform sampler3D N;uniform float cover,drift,high,nightK,seed,part,far;uniform vec3 nightT,nightH;out vec4 o;const float PI=3.14159265;
 float mapH(vec3 p,out float hf){float r=length(p.xz);vec2 w=(p.xz+vec2(drift,0.))/1000.;float a=textureLod(N,vec3(w/46.,.13),0.).r,b=textureLod(N,vec3(w/17.+.37,.61),0.).g;float big=smoothstep(.40,.72,a*.62+b*.46);float topH=mix(1500.,6200.,pow(big,1.3))*mix(.55,1.,smoothstep(4000.,26000.,r));hf=(p.y-950.)/max(200.,topH-950.);return big;}
 float dn(vec3 p,int fine){float hf,big=mapH(p,hf);if(hf<0.||hf>1.||big<=0.)return 0.;vec3 w=(p+vec3(drift,0.,0.))/1000.;vec4 n=textureLod(N,w/vec3(9.5,8.,9.5),0.);float sh=smoothstep(0.,.07,hf)*(1.-smoothstep(.55,1.,hf)*.85);float c=n.r*.42+n.g*.62;float d=c*sh-(1.02-cover*big);if(d<=0.)return 0.;if(fine>0){vec4 m=textureLod(N,w/2.1,0.);d-=(.34*(1.-m.b)+.20*(1.-m.a))*(.35+.35*hf)*(1.-smoothstep(.0,.55,d));if(fine>1){float e=textureLod(N,w/.62,0.).b;d-=.10*(1.-e)*(1.-smoothstep(0.,.3,d));}}return clamp(d*3.2,0.,1.);}
 float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
 void main(){float az=(q.x-.5)*2.*PI,el=q.y*q.y*PI*.5;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));vec3 T;vec3 sky=scatter(d,sun,T);float up=clamp(d.y,0.,1.);sky+=nightK*mix(nightH,nightT,pow(up,.42));
  float tr=1.;vec3 L=vec3(0.);float mu=dot(d,sun),ph=mix(hg(mu,.72),hg(mu,-.22),.42)+.018;
  {float t=9000./max(.02,d.y+.045);vec2 w=(d.xz*t+vec2(drift*2.,0.))/1000.;float c=textureLod(N,vec3(w.x/64.,w.y/21.,.3),0.).r*.6+textureLod(N,vec3(w.x/18.,w.y/6.,.8),0.).r*.4;c=smoothstep(.50,.86,c)*high*smoothstep(.02,.16,d.y);vec3 lit=S2*(ph*9.+.30)+(AT+AH)*.35;L+=lit*c*.55;tr*=1.-c*.42;}
  float sl=d.y,cr=1./(2.*RE);float t0=(-sl+sqrt(sl*sl+4.*cr*950.))/(2.*cr),t1=min((-sl+sqrt(sl*sl+4.*cr*6300.))/(2.*cr),95e3);if(cover>.05&&t0<90e3){float jit=h2(gl_FragCoord.xy+seed*31.7),t=t0;float dl=max(70.,(t1-t0)/150.)*far;t+=dl*jit;float wd=0.,ww=0.;
   for(int i=0;i<230;i++){if(t>t1||tr<.012)break;vec3 p=d*t;p.y=t*sl+t*t*cr;float st=max(dl,t*.0042*far);float hf,big=mapH(p,hf);if(big<=0.||hf>1.05){t+=st*2.4;continue;}float de=dn(p,2);if(de>0.){float od=0.,sst=110.;vec3 lp=p;for(int k=0;k<6;k++){lp+=sun*sst*.5;od+=dn(lp,k<2?1:0)*sst;lp+=sun*sst*.5;sst*=1.75;}
     float hk=clamp((p.y-900.)/4300.,0.,1.);vec3 sc=hk<.4?mix(S0,S1,hk/.4):mix(S1,S2,(hk-.4)/.6);float be=exp(-od*.0048)*.82+exp(-od*.0011)*.20+.022;float pw=1.-exp(-de*9.);vec3 lit=sc*22.*be*(ph*1.35+.032)*mix(.55,1.,pw)+(AT*.95+AH*.42)*mix(.34,1.05,clamp(hf,0.,1.))+nightK*(nightT+nightH)*.32*mix(.5,1.,hf);
     float a=1.-exp(-de*st*.0105);L+=tr*a*lit;wd+=tr*a*t;ww+=tr*a;tr*=1.-a;}t+=st*(de>0.?1.:1.35);}
   if(ww>0.){float hz=1.-exp(-wd/ww/52e3);L=mix(L,sky*(1.-tr),hz*.82);}}
  o=vec4(sky*tr+L,tr*clamp(T.g,0.,1.))*part;}`];
/** Lamps in a dark room, for things that stand in front of a background of ours. */
export const LAMPS = [`${FULL}out vec2 q;void main(){q=P[gl_VertexID]*.5+.5;gl_Position=vec4(P[gl_VertexID],0,1);}`,
`in vec2 q;uniform vec3 sun,key,room;uniform float part;out vec4 o;const float PI=3.14159265;
 float pane(vec3 d,vec3 c,vec2 s,float e){vec3 r=normalize(cross(vec3(0,1,0),c)+1e-5),u=cross(c,r);float z=dot(d,c);if(z<=0.)return 0.;vec2 p=abs(vec2(dot(d,r),dot(d,u))/z)-s;return smoothstep(e,-e,max(p.x,p.y));}
 void main(){float az=(q.x-.5)*2.*PI,el=q.y*q.y*PI*.5;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));vec3 s=normalize(vec3(sun.x,max(.25,sun.y),sun.z));vec3 c=room*mix(1.5,.7,smoothstep(0.,.9,d.y))*(1.+.8*smoothstep(-.4,.9,d.z));c+=key*.42*pane(d,normalize(vec3(-.25*s.x,.42,1.)),vec2(1.15,.34),.22);
  c+=key*1.15*pane(d,s,vec2(.42,.42),.10);c+=mix(key,room*3.,.6)*.55*pane(d,normalize(vec3(-s.x,.35,s.z*.4)),vec2(.22,.8),.12);c+=vec3(.75,.85,1.)*.8*pane(d,normalize(vec3(-s.x*.8,.45,-abs(s.z)-.4)),vec2(.7,.10),.05);c+=room*1.6*pane(d,vec3(0.,1.,0.02),vec2(.5,.5),.3);o=vec4(c,1.)*part;}`];

/* ── what every shader knows ── */
export const ENV = `${HASH}uniform mat4 VP;uniform vec3 eye;uniform float mir,time,panK,fogD,fogM,lodK,expo,ambK;uniform vec3 sunD,sunC;uniform vec4 gnd;uniform sampler2D pan0,pan1;uniform mat4 SH;uniform sampler2DShadow shT;uniform vec2 shJ;uniform float shK,shS;
 vec4 place(vec3 p){return VP*vec4(p.x,p.y*mir,p.z,1.);}
 vec4 skyL(vec3 d,float l){float el=asin(clamp(d.y,0.,1.));vec2 q=vec2(atan(d.x,-d.z)*.15915494+.5,clamp(sqrt(el*.63661977),.0012,.999));float k=max(0.,l+lodK);return mix(textureLod(pan0,q,k),textureLod(pan1,q,k),panK);}
 vec3 amb(vec3 n){return ambK*(skyL(normalize(n+vec3(0.,.75,0.)),7.).rgb*1.1+skyL(normalize(vec3(n.x,.12,n.z)+1e-4),7.).rgb*.6)*mix(.62,1.,n.y*.5+.5)+gnd.rgb*max(0.,-n.y*.6+.2);}
 vec3 around(vec3 d,float l){float w=.02+l*.03;vec3 u=skyL(normalize(vec3(d.x,abs(d.y)+.004,d.z)),l).rgb;return mix(u*gnd.a+gnd.rgb,u,smoothstep(-w,w,d.y));}
 vec3 air(vec3 c,vec3 p){if(fogM<=0.)return c;vec3 v=p-eye;float d=length(v);float f=1.-exp(-d*fogD);vec3 h=skyL(normalize(vec3(v.x,max(0.,v.y)*.6+d*.006,v.z)),4.5).rgb;return mix(c,h,f*fogM);}
 float shade(vec3 p,vec3 n){if(shK<=0.)return 1.;vec4 q=SH*vec4(p+n*shS*1.6,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z>1.)return 1.;c.xy+=shJ;float s=0.;for(int i=0;i<4;i++)s+=textureLod(shT,vec3(c.xy+(vec2(i&1,i>>1)-.5)*.0011,c.z-.0006),0.);return mix(1.,s*.25,shK);}\n`;
/** How a thing is lit: the sun, the whole sky, what it mirrors, and the three rockets that burn brightest. */
export const LIT = `uniform vec3 moonC;uniform vec3 fwP[3],fwC[3];
 vec3 lit(vec3 alb,vec3 n,vec3 p,float rough,float metal){vec3 v=normalize(p-eye);float nl=max(0.,dot(n,sunD)),sh=nl>0.?shade(p,n):1.,nv=clamp(-dot(v,n),0.,1.);vec3 f0=mix(vec3(.04),alb,metal),dif=alb*(1.-metal);vec3 c=dif*(amb(n)+sunC*nl*sh*.42+moonC*max(0.,dot(n,normalize(vec3(.4,.7,.5)))));
  vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.),r=reflect(v,n);c+=around(r,1.5+rough*7.5)*F*(1.-rough*mix(.75,.25,metal));vec3 h=normalize(sunD-v);float g=mix(600.,10.,sqrt(rough));c+=sunC*sh*nl*pow(max(0.,dot(n,h)),g)*(g+2.)*.012*(1.-rough*.6)*mix(1.,.15,smoothstep(.45,.9,rough)*(1.-metal))*mix(vec3(1.),alb*14.,metal);
  for(int i=0;i<3;i++){vec3 q=fwP[i]-p;float d2=dot(q,q)+400.;c+=mix(dif,f0*.6,metal)*fwC[i]*(max(0.,dot(n,q)/sqrt(d2))*.85+.10)/d2;}return c;}\n`;
/** The grain of things, in metres. It goes away before it gets smaller than a pixel, or it would crawl. */
export const SURF = `uniform sampler3D N;
 float tx(vec3 p,float px){return textureLod(N,p,log2(max(1.,px*128.))).r-.5;}
 float fade(float w,float px){return 1.-smoothstep(.22*w,.6*w,px);}
 float seam(float x,float w,float px){return (1.-smoothstep(w,w+max(px,w*.6),abs(x)))*min(1.,w*2.4/max(px,1e-5));}
 float every(float x,float w){return (fract(x/w+.5)-.5)*w;}
 vec3 bump(vec3 n,vec3 p,float h){vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 q=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-q);}
 float foot(vec3 p){return max(length(dFdx(p)),length(dFdy(p)));}\n`;

export const SKY = [`${FULL}uniform vec3 right,up,fwd;uniform vec2 tan_;out vec3 d;void main(){vec2 p=P[gl_VertexID];d=fwd+right*p.x*tan_.x+up*p.y*tan_.y;gl_Position=vec4(p,.99999,1.);}`,
`${ENV}in vec3 d;out vec4 o;uniform float disc,starK;uniform vec3 discC;
 vec3 stars(vec3 v){vec3 a=abs(v);vec2 p=a.x>a.y&&a.x>a.z?v.yz/a.x+vec2(3.*sign(v.x),0.):a.y>a.z?v.xz/a.y+vec2(0.,5.):v.xy/a.z+vec2(7.*sign(v.z),11.);vec3 c=vec3(0.);float px=max(length(dFdx(d)),length(dFdy(d)))/length(d);if(px>.02)px=.0008;for(int i=0;i<3;i++){float s=26.*pow(1.75,float(i));vec2 g=p*s+float(i)*37.,id=floor(g);float m=h2(id+9.),few=.955-.05*float(i)*0.;if(m>few){vec2 r=vec2(h2(id+3.3),h2(id+71.));float l=length((fract(g)-.25-.5*r)/s)/max(px*.95,.0005),x=(m-few)/(1.-few),b=min(.05*pow(1.002-x,-.9),6.);b*=1.+.35*sin(time*(2.+4.*r.x)+r.y*50.);c+=mix(vec3(.70,.84,1.),vec3(1.,.82,.60),r.y*r.y)*b*exp(-l*l);}}return c;}
 void main(){vec3 v=normalize(d);v.y*=mir;float hz=v.y;v=normalize(vec3(v.x,max(v.y,0.),v.z));vec4 s=skyL(v,-lodK);vec3 c=s.rgb;float a=acos(clamp(dot(normalize(vec3(d.x,d.y*mir,d.z)),sunD),-1.,1.));float k=smoothstep(disc*1.03,disc*.97,a);c+=discC*k*s.a*smoothstep(-.0006,.0008,hz);if(starK>0.)c+=stars(v)*starK*s.a*s.a*smoothstep(0.,.12,v.y)/expo;o=vec4(c,1.);}`];

/* ── the sea, and a floor ── */
const PLANE = `${ENV}out vec3 Q;void main(){vec2 k[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(1,1),vec2(-1,-1),vec2(1,1),vec2(-1,1));Q=vec3(eye.x,0.,eye.z)+vec3(k[gl_VertexID].x,0.,k[gl_VertexID].y)*22000.;gl_Position=place(Q);}`;
export const SEA = [PLANE, `${ENV}in vec3 Q;out vec4 o;uniform sampler2D refl;uniform vec2 res;uniform float calm;uniform vec3 deep;uniform sampler3D N;uniform vec3 fwP[3],fwC[3];
 vec3 g(vec2 p,float f){vec3 q=vec3(p*f,time*.045*sqrt(f*14.));vec2 e=vec2(.012,0.);float c=textureLod(N,q,0.).r;return vec3(textureLod(N,q+e.xyy,0.).r-c,textureLod(N,q+e.yxy,0.).r-c,c)/vec3(.012,.012,1.);}
 void main(){vec3 v=Q-eye;float d=length(v);v/=d;vec2 p=Q.xz;float px=d*d/max(.3,eye.y)*.0011;vec2 n=vec2(0.);
  n+=g(p+vec2(time*.35,0.),1./42.).xy*.010*(1.-smoothstep(8.,40.,px));n+=g(p.yx+vec2(0.,time*.3),1./15.).yx*.012*(1.-smoothstep(3.,14.,px));n+=g(p+vec2(-time*.2,time*.24),1./5.2).xy*.011*(1.-smoothstep(1.,5.,px));n+=g(p*1.02+9.,1./1.9).xy*.0075*(1.-smoothstep(.35,1.8,px));n+=g(p.yx+3.,1./.74).yx*.0042*(1.-smoothstep(.14,.7,px));
  float gust=smoothstep(.35,.75,textureLod(N,vec3(p/260.,time*.004),0.).r);n*=calm*(.45+1.1*gust);vec3 nn=normalize(vec3(-n.x,1.,-n.y));
  float c=clamp(dot(-v,nn),0.,1.),F=.04+.96*pow(1.-c,5.);F=mix(F,1.,.30*smoothstep(.0,.75,1.-c)+.06);vec2 uv=gl_FragCoord.xy/res;vec3 rv=reflect(v,nn),r0=reflect(v,vec3(0,1,0));
  // where the turned ray lands, as a shift on the mirror's own picture; long upright smears are what makes it water
  vec4 a=VP*vec4(eye+r0*400.*vec3(1,-1,1),1.),b=VP*vec4(eye+rv*400.*vec3(1,-1,1),1.);vec2 sh=(b.xy/b.w-a.xy/a.w)*.5;sh=clamp(sh,vec2(-.05,-.22),vec2(.05,.22));
  float rough=calm*(.0035+.010*smoothstep(20.,900.,d));vec3 r=vec3(0.);float w=0.;float j=h2(gl_FragCoord.xy+fract(time)*61.);for(int i=0;i<5;i++){float k=(float(i)+j)/5.*2.-1.;vec2 q=uv+sh+vec2(0.,k*rough*2.2);q.y=min(q.y,.998);float ww=1.-abs(k)*.55;r+=min(textureLod(refl,clamp(q,vec2(.001),vec2(.999)),rough*60.*smoothstep(4.,60.,d)).rgb,vec3(90.))*ww;w+=ww;}r/=w;
  vec3 body=deep*(skyL(vec3(0,1,0),8.).rgb*1.6+sunC*max(0.,sunD.y)*.25);vec3 col=mix(body,r,F);o=vec4(air(col,Q),1.);}`];
export const FLOOR = [PLANE, `${ENV}${LIT}${SURF}in vec3 Q;out vec4 o;uniform sampler2D refl;uniform vec2 res;uniform vec3 paint;uniform float gloss,only,room;
 void main(){vec3 v=Q-eye;float d=length(v);v/=d;float px=foot(Q);vec3 n=vec3(0.,1.,0.);float sh=sunD.y>0.?shade(Q,n):1.;if(only>.5){float k=(1.-sh)*.62*clamp(dot(sunC,vec3(.33))*sunD.y*.8,0.,1.);o=vec4(vec3(0.),k);return;}
  float b=tx(vec3(Q.xz*.11,.3),px*.11),f=tx(vec3(Q.xz*1.7,.6),px*1.7);vec3 c=paint*(1.+.10*b+.08*f);float ro=mix(.92,.12,gloss)*(1.+.25*b);vec3 L=c*(amb(n)+sunC*max(0.,sunD.y)*sh*.42+moonC*.7);for(int i=0;i<3;i++){vec3 q=fwP[i]-Q;float d2=dot(q,q)+400.;L+=c*fwC[i]*(max(0.,q.y/sqrt(d2))*.85+.1)/d2;}
  float nv=clamp(-v.y,0.,1.),F=(.04+.96*pow(1.-nv,5.))*mix(.12,1.,gloss)+.10*gloss;vec2 uv=gl_FragCoord.xy/res;vec3 r=vec3(0.);float j=h2(gl_FragCoord.xy+fract(time)*61.);for(int i=0;i<4;i++){float a=(float(i)+j)*2.4,s=sqrt((float(i)+.5)*.25)*(1.-gloss)*.05;r+=min(textureLod(refl,clamp(uv+vec2(cos(a)*.4,sin(a))*s,vec2(.001),vec2(.999)),(1.-gloss)*5.).rgb,vec3(40.));}L+=r*.25*F;
  float far=room>0.?exp(-d/room):1.;o=vec4(air(L,Q),1.)*far;}`];
/** The world onto the film: exposed, its brightest rolled off as film does it, and what's brighter than white left over for the glow. */
export const OVER = [`${FULL}void main(){gl_Position=vec4(P[gl_VertexID],0,1);}`, `uniform sampler2D T;uniform float expo,film,op,sat;out vec4 o;
 vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
 vec3 soft(vec3 c){return mix(c,.78+.22*(1.-exp(-(c-.78)/.22)),step(.78,c));}
 void main(){vec4 c=texelFetch(T,ivec2(gl_FragCoord.xy),0);if(c.a<=0.&&c.r+c.g+c.b<=0.)discard;vec3 x=min(max(c.rgb,0.)*expo,vec3(60.)),y=film>.5?aces(x):soft(x);float l=dot(y,vec3(.2126,.7152,.0722));y=max(vec3(0.),mix(vec3(l),y,sat));y+=max(x-1.6,0.)*.10;o=vec4(y,c.a)*op;}`];

const len = (a) => Math.hypot(...a);
export const sunDir = (el, az) => { const e = el * Math.PI / 180, a = az * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
/** What of the sun gets through at sea level, worked out as the sky's shader does. */
export function through(s) { const RE = 6360e3, RA = 6430e3, p = [0, RE + 30, 0], b = p[1] * s[1], c = p[1] ** 2 - RE * RE; let edge = 1; if (b < 0) { const low = Math.sqrt(Math.max(0, p[1] ** 2 - b * b)) - RE; edge = Math.min(1, Math.max(0, (low + 2500) / 4000)); edge = edge * edge * (3 - 2 * edge); } const L = -b + Math.sqrt(Math.max(0, b * b - (p[1] ** 2 - RA * RA))), q = [0, 0, 0], n = 24; void c; for (let i = 0; i < n; i++) { const h = Math.max(0, len(p.map((v, k) => v + s[k] * L * (i + 0.5) / n)) - RE); q[0] += Math.exp(-h / 8e3) * L / n; q[1] += Math.exp(-h / 1200) * L / n; q[2] += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * L / n; } return [[5.8, 0.65], [13.5, 1.88], [33.1, 0.085]].map(([r, o]) => Math.exp(-(r * 1e-6 * q[0] + 4.4e-6 * q[1] * 0.8 + o * 1e-6 * q[2])) * edge); }
