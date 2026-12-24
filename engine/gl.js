import { MIX } from './cuts.js';
// The drawing: every layer is a sheet in one space, lit in linear light, and the lens and the shutter come last.
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
const NOISE = `float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;
const COLOUR = `vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 srgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 grade(vec3 c,vec4 g){c*=exp2(g.x*2.);if(g.y!=1.)c=pow(max(c,0.)/.18,vec3(g.y))*.18;float y=dot(c,vec3(.2126,.7152,.0722));return max(mix(vec3(y),c,g.z),0.);}
`;
// How much of a sheet is showing: a wipe, a circle opening, or ink soaking in. g is 0..1 across it.
const REVEAL = `uniform vec4 rev;uniform float shape_;float shown(vec2 g){if(rev.x<.5)return 1.;float k=rev.y,s=max(rev.w,.001);if(rev.x<1.5){vec2 d=vec2(cos(rev.z),sin(rev.z)),p=g-.5;float r=(abs(d.x)+abs(d.y))*.5,v=(dot(p,d)+r)/(2.*r);return 1.-smoothstep(k*(1.+s)-s,k*(1.+s),v);}
if(rev.x<2.5){float v=length((g-.5)*vec2(shape_,1.))/length(vec2(shape_,1.)*.5);return 1.-smoothstep(k*(1.+s)-s,k*(1.+s),v);}
float v=.62*fbm(g*vec2(shape_,1.)*3.+rev.z)+.38*length((g-.5)*vec2(shape_,1.))/length(vec2(shape_,1.)*.5);v=clamp((v-.12)/.72,0.,1.);return 1.-smoothstep(k*(1.+s)-s,k*(1.+s),v);}
`;
const VS = `uniform mat4 M;uniform vec4 box;uniform float pad;out vec2 q,p;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);p=box.xy-pad+k*(box.zw+2.*pad);q=p-box.xy;gl_Position=M*vec4(p,0,1);}`;
const FULL = `const vec2 P[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3));out vec2 v;void main(){v=P[gl_VertexID]*.5+.5;gl_Position=vec4(P[gl_VertexID],0,1);}`;

const SRC = {
    /* a sheet with a picture on it */
    SHEET: [VS, `${COLOUR}${NOISE}${REVEAL}in vec2 q,p;uniform vec4 box,uv,tint,cc,clip,lay;uniform vec2 off;uniform float round_,blur,clipK;uniform sampler2D T;out vec4 o;
vec4 at(vec2 k,float l){vec4 c=textureLod(T,uv.xy+k*uv.zw,l);vec2 e=vec2(textureSize(T,0))*abs(uv.zw),d=min(k,1.-k)*e/exp2(l)+.5;return c*clamp(d.x,0.,1.)*clamp(d.y,0.,1.);}
void main(){vec2 k=q/box.zw;vec4 c;
if(blur>.25){vec2 e=vec2(textureSize(T,0))*abs(uv.zw)/box.zw;float l=max(0.,log2(blur*max(e.x,e.y)*.42));c=vec4(0);float w=0.;for(int i=0;i<24;i++){float r=sqrt((float(i)+.5)/24.),a=float(i)*2.39996+h1(gl_FragCoord.xy)*6.283;float g=exp(-r*r*2.);c+=g*at(k+vec2(cos(a),sin(a))*r*blur*1.5/box.zw,l);w+=g;}c/=w;}
else{vec2 e=vec2(textureSize(T,0)),dx=dFdx(uv.zw*k)*e,dy=dFdy(uv.zw*k)*e;c=texture(T,uv.xy+k*uv.zw,-.35);if(k.x<0.||k.y<0.||k.x>1.||k.y>1.)c=vec4(0);}
float a=1.;if(round_>=0.){vec2 h=box.zw*.5;float r=min(round_,min(h.x,h.y));vec2 d=abs(q-h)-h+r;float s=length(max(d,0.))+min(max(d.x,d.y),0.)-r,f=max(fwidth(s),1e-4);a=blur>.25?1.:clamp(.5-s/f,0.,1.);}
if(clipK>0.){vec2 z=p+off;float f=max(fwidth(z.y),1e-4);a*=clamp((z.y-clip.y)/f+.5,0.,1.)*clamp((clip.w-z.y)/f+.5,0.,1.);if(clipK>1.)a*=smoothstep(0.,clipK,z.y-clip.y)*smoothstep(0.,clipK,clip.w-z.y);}
a*=shown((p-lay.xy)/lay.zw);vec3 r=c.a>0.?lin(clamp(c.rgb/c.a,0.,1.)):vec3(0);if(cc.w>.5)r=grade(r,cc);a*=c.a*tint.a;o=vec4(r*tint.rgb*a,a);}`],
    /* a shape, exact at any size */
    SHAPE: [VS, `${NOISE}${REVEAL}in vec2 q,p;uniform vec4 box,c0,c1,lay;uniform float kind,round_,stroke,drawn,feather,sides,angle;out vec4 o;
float seg(vec2 a,vec2 b,vec2 z){vec2 d=b-a;return length(z-a-d*clamp(dot(z-a,d)/dot(d,d),0.,1.));}
void main(){vec2 h=box.zw*.5,z=q-h;float s,go=1.;if(kind<.5){float r=min(round_,min(h.x,h.y));vec2 d=abs(z)-h+r;s=length(max(d,0.))+min(max(d.x,d.y),0.)-r;go=q.x/box.z;}
else if(kind<2.5){vec2 k=z/h;float l=length(k);vec2 g=k/h;s=l>0.?(l-1.)*l/max(length(g),1e-6):-min(h.x,h.y);go=fract(atan(z.x,-z.y)/6.28318+1.);}
else if(kind<3.5){float r=h.y;s=seg(vec2(-h.x+r,0),vec2(h.x-r,0),z)-r;go=q.x/box.z;}
else{float an=3.14159/sides,R=min(h.x,h.y);vec2 y=z/h*R;float a=atan(y.x,-y.y),b=abs(mod(a+an,2.*an)-an);vec2 w=length(y)*vec2(cos(b),sin(b)),A=vec2(R,0),B=(kind<4.5?R*cos(an):R*.45)*vec2(cos(an),sin(an)),e=B-A,f=w-A;s=length(f-e*clamp(dot(f,e)/dot(e,e),0.,1.))*(e.x*f.y-e.y*f.x>0.?-1.:1.);go=fract(a/6.28318+1.);}
float f=max(fwidth(s),1e-4)+feather;if(stroke>0.)s=abs(s+stroke*.5)-stroke*.5;float a=feather>0.?1.-smoothstep(-f,0.,s):clamp(.5-s/f,0.,1.);
if(drawn<1.){float e=max(fwidth(go),1e-4);if(e>.5)e=1e-3;a*=clamp((drawn-go)/e+.5,0.,1.);}
vec2 d=vec2(cos(angle),sin(angle));float k=clamp(dot(z/h,d)*.5/(abs(d.x)+abs(d.y))*1.+.5,0.,1.);vec4 c=mix(c0,c1,k);a*=c.a*shown((p-lay.xy)/lay.zw);o=vec4(c.rgb*a,a);}`],
    /* what's behind everything */
    BACK: [FULL, `${NOISE}in vec2 v;uniform vec3 c0,c1,c2;uniform vec2 res,cam;uniform float kind,amt,time,zoom,angle,seed,alpha,gain;out vec4 o;
void main(){float A=res.x/res.y;vec2 u=(vec2(v.x,1.-v.y)-.5)*vec2(A,1.),z=(u+cam)/zoom;vec3 c=c0;float t=time;
if(kind<.5){vec2 g=vec2((u.x-sin(t*.5+seed)*.04*A)/(.6*A),(u.y-.6)/.62)/zoom;c+=c1*amt*pow(max(0.,1.-length(g)/1.2),1.8);vec2 b=vec2((u.x+.4*A)/(.45*A),(u.y+.6)/.5)/zoom;c+=c2*amt*.55*pow(max(0.,1.-length(b)),1.6);}
else if(kind<1.5){float a=angle+sin(t*.21+seed)*.12;vec2 d=vec2(cos(a),sin(a));float k=dot(u,d)/(abs(d.x)*A+abs(d.y))+.5;k=k*zoom+(1.-zoom)*.5+(fbm(u*1.3+t*.05+seed)-.5)*.25;c=mix(c0,mix(c1,c2,smoothstep(.5,1.1,k)),smoothstep(0.,1.,k)*min(amt*2.,1.));}
else if(kind<2.5){}
else if(kind<3.5){vec2 p=z*1.5+seed*7.;vec2 w=vec2(fbm(p+t*.06),fbm(p+vec2(5.2,1.3)-t*.05));float f=fbm(p+2.4*w+t*.04),g=fbm(p*1.7-1.8*w.yx+9.);c=c0+c1*amt*pow(smoothstep(.35,.85,f),1.6)*1.4+c2*amt*pow(smoothstep(.4,.9,g),1.8)*1.3;}
else if(kind<4.5){c+=c2*amt*.35*pow(fbm(z*1.1+seed),3.);c+=c1*amt*.10*pow(fbm(z*1.6+seed+4.),4.);for(int i=0;i<4;i++){float d=22.*pow(1.6,float(i));vec2 p=(u/zoom+cam/(1.+float(3-i)*1.4)+vec2(t*.0016*float(4-i),0.))*d+seed*13.+float(i)*31.,id=floor(p);vec2 r=h2(id);float m=h1(id+9.),few=.965-.10*smoothstep(.35,.75,fbm(id/d*1.6+seed));if(m>few){vec2 e=(fract(p)-.2-.6*r)/d*res.y;float x=(m-few)/(1.-few),b=min(.035*pow(1.001-x,-.95),5.),sz=.72+.42*min(b,2.2);b*=1.+.4*sin(t*(1.+3.*r.x)+r.y*40.);c+=mix(vec3(.72,.83,1.),vec3(1.,.84,.66),r.y*r.y)*b*exp(-dot(e,e)/(sz*sz)*(1080./res.y)*(1080./res.y))*1.7;}}}
else if(kind<5.5){float a=atan(u.y,u.x)+t*.06+angle,k=.5+.5*sin(a*24.);k=smoothstep(.35,.65,k);float r=length(u);c=mix(c0,c1,k*amt)*mix(1.,.35,smoothstep(.1,1.1,r/zoom))+c2*amt*.5*exp(-r*r*9.);}
else if(kind<6.5){float y=u.y+.02;c=c0+c1*amt*.55*exp(-abs(y)*9./zoom)+c2*amt*.22*exp(-abs(y)*2.4);if(y>0.){float d=.22/max(y,.0015);vec2 g=vec2(u.x*d*2.2,d*2.2+t*.6)*2./zoom;vec2 f=fwidth(g),l=abs(fract(g-.5)-.5)/max(f,1e-4);float k=(1.-min(l.x,1.))*min(1.,.35/f.x)+(1.-min(l.y,1.))*min(1.,.35/f.y);c+=c1*amt*2.4*min(k,1.)*exp(-d*.10);}}
else if(kind<7.5){float s=smoothstep(-.6,.15,u.y);c=mix(c0,c1*amt,pow(s,2.6))+c2*amt*.25*exp(-pow(length(u-vec2(.28*A,-.12))*5.,2.));for(int i=0;i<6;i++){float n=float(i),y=.04+n*.075,a=1.6+n*.7;float e=y+.020*(1.+n*.35)*sin(u.x*a*2.+t*(.35+.12*n)+n*1.9+seed)+.012*sin(u.x*a*5.1-t*(.5+.1*n)+n);float k=smoothstep(-1.,1.,(u.y-e)*res.y);vec3 w=mix(c1*amt*.42,c0*.5,(n+1.)/6.);c=mix(c,w+c1*amt*.10*exp(-max(0.,u.y-e)*46.),k);}}
else if(kind<8.5){for(int i=0;i<3;i++){float d=(2.2+float(i)*1.5)/zoom;vec2 p=(u+cam*(.4+.3*float(i))+vec2(sin(t*.11+float(i)),t*.012*(1.+float(i))))*d+seed*5.+float(i)*17.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 id=floor(p)+vec2(x,y),r=h2(id);float m=h1(id+3.);if(m<.45)continue;float R=.16+.22*r.x,l=length(p-id-.15-.7*r);float k=smoothstep(R,R-.05-.03*float(i),l)*(.55+.45*smoothstep(R*.4,R,l));c+=mix(c1,c2,step(.5,r.y))*k*amt*.38*(.6+.4*sin(t*.7*r.x+r.y*30.));}}}
else{float f=fbm(z*5.+seed),g=vn(z*vec2(420.,38.)+seed)*.5+vn(z*vec2(46.,380.))*.5;c=c0*(1.-amt*.16*(f-.45)-amt*.12*(g-.5));c=mix(c,c1,amt*.05*smoothstep(.55,.9,fbm(z*2.+3.)));}
o=vec4(c*gain*alpha,alpha);}`],
    /* the lens's glow, down and up again */
    DOWN: [FULL, `in vec2 v;uniform sampler2D T;uniform vec2 px;uniform float first;out vec4 o;vec3 s(vec2 d){vec3 c=min(textureLod(T,v+d*px,0.).rgb,vec3(60));if(first>.5){float y=max(c.r,max(c.g,c.b));c*=smoothstep(.6,1.6,y);}return c;}
void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;o=vec4(c,1);}`],
    UP: [FULL, `in vec2 v;uniform sampler2D T;uniform vec2 px;uniform float k;out vec4 o;void main(){vec3 c=textureLod(T,v,0.).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;c+=textureLod(T,v+d*px,0.).rgb;}for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=2.*textureLod(T,v+vec2(cos(a),sin(a))*px,0.).rgb;}o=vec4(c/16.*k,1);}`],
    MIX: [FULL, NOISE + MIX],
    ACC: [FULL, `in vec2 v;uniform sampler2D T;uniform float w;out vec4 o;void main(){o=vec4(texelFetch(T,ivec2(gl_FragCoord.xy),0).rgb*w,1);}`],
    LAST: [FULL, `${COLOUR}${NOISE}in vec2 v;uniform sampler2D T,B;uniform vec2 res;uniform float bloom,expo,con,sat,warm,vig,grain,lift,fade,seed;out vec4 o;
void main(){vec3 c=texelFetch(T,ivec2(gl_FragCoord.xy),0).rgb;if(bloom>0.)c+=texture(B,v).rgb*bloom;c*=expo;if(warm!=0.)c*=vec3(1.+.22*warm,1.+.02*warm,1.-.26*warm);if(con!=1.)c=pow(max(c,0.)/.18,vec3(con))*.18;if(sat!=1.){float y=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(y),c,sat),0.);}
if(vig>0.){vec2 p=(v-.5)*2.;c*=mix(1.,smoothstep(1.75,.35,length(p*vec2(.92,1.))),vig);}c=c*(1.-lift)+lift;c*=1.-fade;
vec3 s=srgb(min(c,1.));vec3 over=max(c-1.,0.);s=min(s+vec3(dot(over,vec3(.33)))*.12*step(.0001,over.r+over.g+over.b),1.);
if(grain>0.){vec2 g=floor(gl_FragCoord.xy*1080./res.y);float n=h1(g+seed*vec2(37.,17.))+h1(g+seed*vec2(11.,59.)+71.)-1.;float y=dot(s,vec3(.3,.6,.1));s+=n*grain*.055*(1.-.55*y)*(1.-fade);}
o=vec4(s,1);}`],
    /* packed as the encoder wants it: the whole of Y, then U, then V, four bytes to a pixel */
    PACK: [FULL, `uniform sampler2D T;uniform ivec2 S;out vec4 o;vec3 at(int x,int y){return texelFetch(T,ivec2(x,S.y-1-y),0).rgb;}
float Y(int x,int y){return (16.+219.*dot(at(x,y),vec3(.2126,.7152,.0722)))/255.;}
float C(int i,int pl){int w=S.x/2,x=(i%w)*2,y=(i/w)*2;vec3 c=(at(x,y)+at(x,y+1))*.25+(at(min(x+1,S.x-1),y)+at(min(x+1,S.x-1),y+1))*.125+(at(max(x-1,0),y)+at(max(x-1,0),y+1))*.125;float l=dot(c,vec3(.2126,.7152,.0722));return (128.+224.*(pl==0?(c.b-l)/1.8556:(c.r-l)/1.5748))/255.;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int i=(p.y*(S.x/4)+p.x)*4,n=S.x*S.y;vec4 r;for(int k=0;k<4;k++){int j=i+k;r[k]=j<n?Y(j%S.x,j/S.x):j<n+n/4?C(j-n,0):C(j-n-n/4,1);}o=r;}`],
    /* small things in the air: every one of them is worked out from its number and the time */
    BITS: [`${NOISE}uniform mat4 M;uniform vec2 area;uniform float kind,time,big,wind,seed;uniform vec3 c0,c1;out vec2 q;out vec4 c;flat out float k_;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float n=float(gl_InstanceID);vec2 a=h2(vec2(n,seed)),b=h2(vec2(n+.5,seed+7.)),d=h2(vec2(n*1.3,seed+19.));float z=a.x,t=time;vec2 w=area*1.25;vec3 p;vec2 s=vec2(1);float al=1.;vec3 col=c0;k_=kind;mat2 R=mat2(1);
if(kind<.5){float v=26.+z*70.+d.x*20.;p.y=mod(b.y*w.y+t*v,w.y)-w.y*.5;p.x=mod(b.x*w.x+sin(t*(.4+d.x*.6)+d.y*6.28)*(18.+z*30.)+t*(wind*70.-14.-z*22.),w.x)-w.x*.5;float g=step(.95,z);s=vec2(mix(1.2+z*3.4,7.+d.x*9.,g)*big);al=mix(.35+z*.55,.22,g);}
else if(kind<1.5){float v=1500.+z*1300.;p.y=mod(b.y*w.y+t*v,w.y)-w.y*.5;float sl=wind*.22-.05;p.x=mod(b.x*w.x+t*v*sl,w.x)-w.x*.5;s=vec2(.9+z*1.1,22.+z*40.)*big;R=mat2(cos(sl),sin(sl),-sin(sl),cos(sl))*1.;R=transpose(R);al=.10+z*.24;}
else if(kind<2.5){float v=34.+z*90.;p.y=w.y*.5-mod(b.y*w.y+t*v,w.y);p.x=mod(b.x*w.x+sin(t*(.6+d.x)+d.y*6.28)*(22.+z*46.)+t*wind*60.,w.x)-w.x*.5;s=vec2((1.6+z*3.4)*big);float f=.55+.45*sin(t*(3.+5.*d.x)+d.y*40.);al=f*(.4+.6*z);col=mix(c1,c0,d.x*.6);col*=2.6;}
else if(kind<3.5){p.x=mod(b.x*w.x+sin(t*.13*(1.+d.x)+d.y*6.28)*60.+t*(wind*40.+6.),w.x)-w.x*.5;p.y=mod(b.y*w.y+cos(t*.11*(1.+d.y)+d.x*6.28)*50.-t*5.,w.y)-w.y*.5;s=vec2((1.+z*z*7.)*big);al=(.08+.32*(1.-z))*(.5+.5*sin(t*(.4+d.x)+d.y*30.));}
else if(kind<4.5){float v=120.+z*170.;p.y=mod(b.y*w.y+t*v,w.y)-w.y*.5;p.x=mod(b.x*w.x+sin(t*(1.+d.x*1.4)+d.y*6.28)*(24.+z*46.)+t*wind*90.,w.x)-w.x*.5;float r=t*(2.+5.*d.x)*(d.y>.5?1.:-1.)+n;s=vec2(6.+z*5.,(10.+z*8.)*abs(cos(t*(3.+4.*d.y)+n)))*big;R=mat2(cos(r),sin(r),-sin(r),cos(r));vec3 o=fract(vec3(d.x*3.1,d.x*3.1+.33,d.x*3.1+.67));col=d.y<.4?c0:d.y<.8?c1:mix(c0,c1,.5)+.15*o;al=1.;}
else{p.xy=(b-.5)*w;float ph=fract(t*(.22+.3*d.x)+d.y),f=sin(ph*3.14159);f*=f;s=vec2((8.+34.*z*z)*f*big);al=f;col=mix(c0,c1,d.x)*2.2;}
p.z=kind>4.5?0.:(1.-z)*500.;q=k;c=vec4(col,al);gl_Position=M*vec4(p.xy+R*(k*s),p.z,1);}`,
    `in vec2 q;in vec4 c;flat in float k_;uniform float gain,alpha;out vec4 o;void main(){float a;if(k_<.5)a=1.-smoothstep(.2,1.,length(q));else if(k_<1.5)a=(1.-abs(q.x))*(1.-q.y*q.y);else if(k_<2.5){float r=length(q);a=exp(-r*r*5.)*(1.-smoothstep(.8,1.,r));}else if(k_<3.5)a=1.-smoothstep(.0,1.,length(q));else if(k_<4.5)a=1.;else{vec2 e=abs(q);a=max(0.,1.-length(q))*exp(-min(e.x,e.y)*26.)+exp(-dot(q,q)*60.);}
a*=c.a*alpha;vec3 r=c.rgb*gain;bool add=k_>1.5&&k_<2.5||k_>4.5;o=vec4(r*a,add?0.:a);}`],
    FIRE: [`${NOISE}uniform mat4 M;uniform vec2 area;uniform float time,big,seed,rate;uniform vec3 c0,c1;const int S=110,L=9;out vec2 q;out vec4 c;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;int tr=gl_InstanceID%L,sp=(gl_InstanceID/L)%S,bu=gl_InstanceID/(L*S);float now=floor(time*rate),b=now-float(bu)+1.;vec2 r=h2(vec2(b,seed)),r2=h2(vec2(b+.5,seed+3.));float at=(b+.35*r2.x)/rate,a=time-at-float(tr)*.030;q=k;c=vec4(0);gl_Position=vec4(2,2,2,1);if(b<0.)return;
vec2 O=vec2((r.x-.5)*.86,-.10-.32*r.y)*area;float R=(.17+.13*r2.y)*area.y*big;vec2 e=h2(vec2(float(sp),b+seed));float th=e.x*6.28318,cz=e.y*2.-1.,sz=sqrt(1.-cz*cz);vec3 dir=vec3(cos(th)*sz,sin(th)*sz,cz)*(.86+.14*h1(vec2(float(sp)+9.,b)));bool wil=r2.x>.7;vec3 col=mix(c0,c1,step(.5,h1(vec2(b,seed+5.))));vec3 p;float s,al;
if(a>=0.){if(a>3.4)return;float g=(1.-exp(-2.6*a))/1.;p=vec3(O,0)+dir*R*g+vec3(0,(wil?.075:.045)*area.y*a*a,0);al=exp(-a*(wil?.9:1.6))*(1.-float(tr)/float(L))*(.65+.35*sin(a*50.+float(sp)));s=2.3*big;col=mix(col*1.4+.5,col,min(1.,a*2.5));}
else{if(sp>0||a<-.9)return;float h=(a+.9)/.9;p=vec3(O.x+sin(h*9.)*2.,mix(area.y*.55,O.y,1.-(1.-h)*(1.-h)),0);al=.5*(1.-float(tr)/float(L));s=2.*big;col=vec3(1.,.75,.45);}
s*=1080./1080.;c=vec4(col*3.4*al,0);gl_Position=M*vec4(p.xy+k*s*2.,p.z,1);}`,
    `in vec2 q;in vec4 c;uniform float gain,alpha;out vec4 o;void main(){float r=dot(q,q);o=vec4(c.rgb*exp(-r*4.5)*(1.-smoothstep(.7,1.,r))*gain*alpha,0);}`],
};

export function make(cv) {
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('This computer gave no WebGL 2, so nothing can be drawn.');
    gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear'); const AN = gl.getExtension('EXT_texture_filter_anisotropic'); const P = {};
    const prog = (name) => {
        if (P[name]) return P[name]; const [vs, fs] = SRC[name], p = gl.createProgram();
        for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(k); gl.shaderSource(x, HEAD + s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(x)}`); gl.attachShader(p, x); }
        gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
        const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name); u[a.name] = { l, t: a.type }; }
        const set = (o) => { for (const k in o) { const x = u[k], v = o[k]; if (!x) continue; switch (x.t) { case gl.FLOAT: gl.uniform1f(x.l, v); break; case gl.FLOAT_VEC2: gl.uniform2f(x.l, v[0], v[1]); break; case gl.FLOAT_VEC3: gl.uniform3f(x.l, v[0], v[1], v[2]); break; case gl.FLOAT_VEC4: gl.uniform4f(x.l, v[0], v[1], v[2], v[3]); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(x.l, false, v); break; case gl.INT_VEC2: gl.uniform2i(x.l, v[0], v[1]); break; case gl.SAMPLER_2D: { const n = k === 'B' ? 1 : 0; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(x.l, n); break; } default: gl.uniform1i(x.l, v); } } };
        return (P[name] = { use: () => gl.useProgram(p), set });
    };
    const vao = gl.createVertexArray();
    const tex = (src, old, { mips = true } = {}) => {
        const t = old || { t: gl.createTexture() }; t.w = src.displayWidth || src.videoWidth || src.width; t.h = src.displayHeight || src.videoHeight || src.height; gl.bindTexture(gl.TEXTURE_2D, t.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips) { gl.generateMipmap(gl.TEXTURE_2D); if (AN) gl.texParameterf(gl.TEXTURE_2D, AN.TEXTURE_MAX_ANISOTROPY_EXT, 8); } return t;
    };
    const target = (fmt, w, h, linear = true, mips = 1) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips, fmt, w, h); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, linear ? gl.LINEAR : gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (mips > 1) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return { t, f, w, h, mips }; };
    const drop = (o) => { if (!o) return; if (o.t) gl.deleteTexture(o.t); if (o.f) gl.deleteFramebuffer(o.f); };
    const to = (r) => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.f : null); gl.viewport(0, 0, r ? r.w : cv.width, r ? r.h : cv.height); };
    const pass = (name, r, set) => { const p = prog(name); p.use(); to(r); p.set(set); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const mip = (r) => { gl.bindTexture(gl.TEXTURE_2D, r.t); gl.generateMipmap(gl.TEXTURE_2D); };
    const quad = (name, set, n = 0) => { const p = prog(name); p.use(); p.set(set); gl.bindVertexArray(vao); if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); else gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    return { gl, prog, tex, target, drop, to, pass, quad, mip };
}
