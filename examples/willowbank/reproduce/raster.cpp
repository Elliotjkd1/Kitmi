#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>
using namespace std;
struct V{float x,y,z;};
V operator-(V a,V b){return {a.x-b.x,a.y-b.y,a.z-b.z};}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
struct T{V pt[3];float R,G,B,id;};
struct C{float r,g,b;};
C mix(C a,C b,float w){return {a.r*(1-w)+b.r*w,a.g*(1-w)+b.g*w,a.b*(1-w)+b.b*w};}
struct P{float z=-1e6;int id=-1;C c={255,255,255};V n={0,0,0};};
extern "C"
#if defined(_WIN32)
__declspec(dllexport)
#endif
void draw(unsigned char *out,int W,int H,int mult,T* tr,int N,float* cam,float scale,float dx,float dy,int new0,int mode){
 int w=W*mult,h=H*mult;V u={cam[0],cam[1],cam[2]},v={cam[3],cam[4],cam[5]},k={cam[6],cam[7],cam[8]};
 scale*=mult;dx*=mult;dy*=mult;
 vector<P> data(w*h);
 for(int i=0;i<N;i++){
  const T &q=tr[i];V p[3];
  for(int j=0;j<3;j++){p[j]={dot(u,q.pt[j])*scale+dx,dy-dot(v,q.pt[j])*scale,dot(k,q.pt[j])};}
  V a=p[0],b=p[1],c=p[2],t=b-a,r=c-a;
  V n=cross(t,r);
  if (fabs(n.z)<1e-5) continue;
  int x0=max(0,(int)ceil(min({a.x,b.x,c.x}))), y0=max(0,(int)ceil(min({a.y,b.y,c.y})));
  int x1=min(w-1,(int)floor(max({a.x,b.x,c.x}))),y1=min(h-1,(int)floor(max({a.y,b.y,c.y})));
  if(x1<x0||y1<y0)continue;
  float inv=1.f/n.z;
  n.x*=scale;n.y*=scale;
  float ln=(n.z>0?1.f:-1.f)/sqrtf(dot(n,n));
  n.x*=ln;n.y*=ln;n.z*=ln;
  float diffuse=0.76f+.26f*(-.43f*n.x-.74f*n.y+.52f*n.z);
  C col={min(q.R*diffuse+2,255.f),min(255.f,q.G*diffuse+2),min(255.f,q.B*diffuse+3)};
  if(q.id<new0){
   float L=.21f*col.r+.7f*col.g+.09f*col.b;
   col=mix(mix({218,225,229},{255,255,255},L*.0036f),col,.16f);
  }
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
   float tx=x-a.x,ty=y-a.y;
   float alpha=(tx*r.y-ty*r.x)*inv,beta=(ty*t.x-tx*t.y)*inv;
   if(alpha<-.00001||beta<-.00001||alpha+beta>1.00001)continue;
   float dep=a.z+t.z*alpha+r.z*beta;
   auto &d=data[w*y+x];
   if(dep>=d.z)d={dep,int(q.id),col,n};
  }
 }
 const int dd[8]={1,-1,w,-w,1+w,1-w,w-1,-1-w};
 for(int Y=0;Y<H;Y++) for(int X=0;X<W;X++){
  C cc={0,0,0};
  for(int aa=0;aa<mult;aa++)for(int bb=0;bb<mult;bb++){
   int x=X*mult+aa,y=Y*mult+bb,j=y*w+x; auto &d=data[j];
   bool now=d.id>=new0;
   C col=d.c;
   if(x>1&&x<w-2&&y>1&&y<h-2){
    int gap=0,edge=0,nowedge=0;
    for(int t=0;t<8;t++){
     auto &e=data[j+dd[t]];
     if(e.id!=d.id){
      gap++;
      if(e.id>=new0)nowedge++;
     } else if(dot(e.n,d.n)<.75f || fabs(e.z-d.z)>.15f)edge++;
    }
    if(now){
     if(gap>0){col=mix(col,{23,45,58},gap==1?.56f:.93f);}
     else if(edge>=1)col=mix(col,{20,31,44},edge==1?.24f:.62f);
    } else if(nowedge>0)col=mix(col,mode==1?C{37,77,82}:C{36,54,67},nowedge==1?.45f:.84f);
    else if(d.id>=0 && (gap>0||edge>1))col=mix(col,{98,124,140},gap?.34f:.21f);
    else if(d.id<0 && gap>1)col=mix(col,{182,197,202},.6f);
   }
   cc.r+=col.r;cc.g+=col.g;cc.b+=col.b;
  }
  int ix=3*(Y*W+X),a=mult*mult;out[ix]=round(cc.r/a);out[ix+1]=round(cc.g/a);out[ix+2]=round(cc.b/a);
 }
}
