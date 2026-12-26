/* Catarse Vision training prototype: synthetic 16x16 monochrome sketches.
 * Native CPU trainer. Runtime inference remains the small C/WASM module.
 * Classes: line, circle, square, triangle, ellipse, cross.
 */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>

#define IN 256
#define H 24
#define C 6
#define TRAIN_PER_CLASS 900
#define TEST_PER_CLASS 240
#define EPOCHS 45
#define PI 3.14159265358979323846
#define MODEL_VERSION 1

static float w1[H][IN], b1[H], w2[C][H], b2[C];
static uint32_t rng_state = 0xC47A25E1u;
static uint32_t rnd(void) { rng_state ^= rng_state << 13; rng_state ^= rng_state >> 17; rng_state ^= rng_state << 5; return rng_state; }
static float randf(void) { return (rnd() & 0xFFFFFFu) / 16777215.0f; }
static float rangef(float a, float b) { return a + (b-a)*randf(); }
static float clampf(float x,float a,float b){return x<a?a:(x>b?b:x);}
static float minf(float a,float b){return a<b?a:b;}
static float maxf(float a,float b){return a>b?a:b;}

static float segdist(float px,float py,float ax,float ay,float bx,float by) {
  float dx=bx-ax,dy=by-ay,den=dx*dx+dy*dy;
  float t=den>1e-6f?clampf(((px-ax)*dx+(py-ay)*dy)/den,0,1):0;
  float x=ax+t*dx,y=ay+t*dy; return sqrtf((px-x)*(px-x)+(py-y)*(py-y));
}
static void make_sample(float *im,int cls) {
  float cx=rangef(7.0f,9.0f),cy=rangef(7.0f,9.0f),s=rangef(4.0f,6.2f);
  float angle=rangef(-0.45f,0.45f),cs=cosf(angle),sn=sinf(angle),th=rangef(0.65f,1.35f);
  for(int y=0;y<16;y++) for(int x=0;x<16;x++) {
    float dx=x-cx,dy=y-cy,rx=cs*dx+sn*dy,ry=-sn*dx+cs*dy;
    float d=100.0f;
    if(cls==0) d=fabsf(ry*0.85f-rx*0.35f); /* diagonal-ish line */
    if(cls==1) d=fabsf(sqrtf(rx*rx+ry*ry)-s);
    if(cls==2) d=maxf(fabsf(rx),fabsf(ry)); d=(cls==2)?fabsf(d-s):d;
    if(cls==3) {
      float d1=segdist(rx,ry,0,-s, -s*0.86f,s*0.72f);
      float d2=segdist(rx,ry,-s*0.86f,s*0.72f,s*0.86f,s*0.72f);
      float d3=segdist(rx,ry,s*0.86f,s*0.72f,0,-s); d=minf(d1,minf(d2,d3));
    }
    if(cls==4) d=fabsf(sqrtf((rx*rx)/(s*s)+(ry*ry)/(s*0.68f*s*0.68f))-1.0f)*s*0.75f;
    if(cls==5) d=minf(segdist(rx,ry,-s,0,s,0),segdist(rx,ry,0,-s,0,s));
    float v=clampf((th-d)/th,0,1);
    if(randf()<0.008f) v=rangef(0.0f,0.35f);
    im[y*16+x]=v;
  }
}
static void forward(const float *x,float *z,float *a,float *out) {
  for(int j=0;j<H;j++){float q=b1[j];for(int i=0;i<IN;i++)q+=w1[j][i]*x[i];z[j]=q>0?q:0;a[j]=z[j];}
  float m=-1e30f;
  for(int k=0;k<C;k++){float q=b2[k];for(int j=0;j<H;j++)q+=w2[k][j]*a[j];out[k]=q;if(q>m)m=q;}
  float sum=0;for(int k=0;k<C;k++){out[k]=expf(out[k]-m);sum+=out[k];}
  for(int k=0;k<C;k++)out[k]/=sum;
}
static void init(void) {
  float s1=sqrtf(2.0f/IN),s2=sqrtf(2.0f/H);
  for(int j=0;j<H;j++)for(int i=0;i<IN;i++)w1[j][i]=rangef(-s1,s1);
  for(int k=0;k<C;k++)for(int j=0;j<H;j++)w2[k][j]=rangef(-s2,s2);
}
static float train_epoch(int epoch) {
  float x[IN],z[H],a[H],p[C],dz[H],loss=0; int correct=0;
  float lr=0.035f*(1.0f-0.65f*(float)epoch/EPOCHS);
  for(int n=0;n<TRAIN_PER_CLASS*C;n++) {
    int cls=n%C; make_sample(x,cls); forward(x,z,a,p);
    loss-=logf(maxf(p[cls],1e-7f)); int pred=0;for(int k=1;k<C;k++)if(p[k]>p[pred])pred=k;if(pred==cls)correct++;
    for(int j=0;j<H;j++){float g=0;for(int k=0;k<C;k++)g+=w2[k][j]*(p[k]-(k==cls));dz[j]=(z[j]>0)?g:0;}
    for(int k=0;k<C;k++){float g=p[k]-(k==cls);for(int j=0;j<H;j++)w2[k][j]-=lr*g*a[j];b2[k]-=lr*g;}
    for(int j=0;j<H;j++){for(int i=0;i<IN;i++)w1[j][i]-=lr*dz[j]*x[i];b1[j]-=lr*dz[j];}
  }
  return (float)correct/(TRAIN_PER_CLASS*C);
}
static float evaluate(void) {
  float x[IN],z[H],a[H],p[C];int good=0,total=TEST_PER_CLASS*C;
  for(int n=0;n<total;n++){int cls=n%C;make_sample(x,cls);forward(x,z,a,p);int pred=0;for(int k=1;k<C;k++)if(p[k]>p[pred])pred=k;if(pred==cls)good++;}
  return (float)good/total;
}
static int8_t quant(float v,float scale){long q=lroundf(v*scale);if(q>127)q=127;if(q< -127)q=-127;return (int8_t)q;}
static float evaluate_quantized(const int8_t *qw1,const int32_t *qb1,const int8_t *qw2,const int32_t *qb2) {
  float x[IN],hidden[H],out[C]; int good=0,total=TEST_PER_CLASS*C;
  for(int n=0;n<total;n++) {
    int cls=n%C; make_sample(x,cls);
    for(int j=0;j<H;j++) {
      int32_t acc=qb1[j];
      for(int i=0;i<IN;i++) { int32_t q=(int32_t)(x[i]*127.0f+0.5f); acc+=q*(int32_t)qw1[j*IN+i]; }
      if(acc<0)acc=0; hidden[j]=(float)acc/(127.0f*127.0f);
    }
    for(int k=0;k<C;k++) {
      int32_t acc=qb2[k];
      for(int j=0;j<H;j++) { int32_t q=(int32_t)(hidden[j]*127.0f+0.5f); acc+=q*(int32_t)qw2[k*H+j]; }
      out[k]=(float)acc/(127.0f*127.0f);
    }
    int pred=0;for(int k=1;k<C;k++)if(out[k]>out[pred])pred=k;if(pred==cls)good++;
  }
  return (float)good/total;
}

int main(int argc,char **argv) {
  const char *out=argc>1?argv[1]:"vision/vision_model.bin";init();
  for(int e=0;e<EPOCHS;e++){float acc=train_epoch(e);if((e+1)%5==0)fprintf(stderr,"epoch %02d/%d train_accuracy %.3f\n",e+1,EPOCHS,acc);}
  float acc=evaluate();fprintf(stderr,"validation_accuracy_float %.4f\n",acc);
  int8_t qw1[H*IN],qw2[C*H];int32_t qb1[H],qb2[C];
  for(int j=0;j<H;j++){for(int i=0;i<IN;i++)qw1[j*IN+i]=quant(w1[j][i],127.0f);qb1[j]=(int32_t)lroundf(b1[j]*127.0f*127.0f);}
  for(int k=0;k<C;k++){for(int j=0;j<H;j++)qw2[k*H+j]=quant(w2[k][j],127.0f);qb2[k]=(int32_t)lroundf(b2[k]*127.0f*127.0f);}
  float qacc=evaluate_quantized(qw1,qb1,qw2,qb2);
  fprintf(stderr,"validation_accuracy_int8 %.4f\n",qacc);
  FILE *f=fopen(out,"wb");if(!f){perror(out);return 2;}
  uint32_t header[4]={0x43565431u,MODEL_VERSION,IN,H};
  int ok=fwrite(header,sizeof(uint32_t),4,f)==4 && fwrite(qw1,1,sizeof(qw1),f)==sizeof(qw1) && fwrite(qb1,sizeof(int32_t),H,f)==H && fwrite(qw2,1,sizeof(qw2),f)==sizeof(qw2) && fwrite(qb2,sizeof(int32_t),C,f)==C;
  fclose(f);if(!ok){fprintf(stderr,"model write failed\n");return 3;}
  printf("Wrote %s | float validation: %.2f%% | INT8 validation: %.2f%% | classes=%d hidden=%d\n",out,acc*100,qacc*100,C,H);
  return 0;
}
