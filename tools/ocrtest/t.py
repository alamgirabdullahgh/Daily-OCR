import io,json,time,re,unicodedata,urllib.parse,requests,subprocess
from PIL import Image
from playwright.sync_api import sync_playwright
AR=["بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ","الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ","إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ","اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ"]
BN=["পরম করুণাময় অসীম দয়ালু আল্লাহর নামে শুরু করছি।","সকল প্রশংসা জগৎসমূহের প্রতিপালক আল্লাহর জন্য।","আমরা শুধু তোমারই ইবাদত করি এবং শুধু তোমারই সাহায্য চাই।","আমাদেরকে সরল পথ দেখাও।"]
TB=[["শব্দ","অর্থ","আয়াত"],["رَبّ","প্রতিপালক","২"],["صِرَاط","পথ","৬"],["عَبَدَ","ইবাদত করা","৫"]]
html='<meta charset="utf-8"><body style="font-family:Noto Sans Bengali;font-size:17px;margin:30px">'+''.join(f'<p dir="rtl" style="font-family:Amiri;font-size:28px;margin:6px">{a}</p><p>{b}</p>' for a,b in zip(AR,BN))+'<table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">'+''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in TB)+'</table>'
with sync_playwright() as p:
    g=p.chromium.launch().new_page(); g.set_content(html); g.pdf(path='typed.pdf',format='A4')
subprocess.run(['pdftoppm','-r','150','-jpeg','-jpegopt','quality=80','-singlefile','typed.pdf','page'],check=True)
Image.open('page.jpg').save('scan.pdf',resolution=150)
B='https://imagetotext.my'
def ocr(f,name):
    s=requests.Session(); s.headers.update({'User-Agent':'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36','Origin':B,'Referer':B+'/'}); s.get(B+'/',timeout=30)
    t0=time.time(); pre=s.post(B+'/api/ocr.php?op=upload',data={'file_name':name},timeout=60).json()
    up=pre.get('upload_url') or pre.get('presigned_url'); key=pre.get('file_key') or pre.get('key')
    ct=pre.get('content_type') or ('application/pdf' if name.endswith('.pdf') else 'image/jpeg')
    requests.put(up,data=open(f,'rb').read(),headers={'Content-Type':ct},timeout=90).raise_for_status()
    fid=s.post(B+'/api/ocr.php?op=create-task',data={'file_key':key},timeout=60).json().get('file_id') or key
    while time.time()-t0<300:
        time.sleep(2)
        j=s.get(B+'/api/ocr.php',params={'op':'status','action':'check_task_status','file_id':fid,'filename':key},timeout=60).json()
        d=j.get('data') or j; st=str(d.get('status') or d.get('state') or '').lower()
        if st=='completed':
            open('tools/ocrtest/raw-'+name.split('.')[-1]+'.json','w').write(json.dumps({'upload':sorted(pre),'status':j},ensure_ascii=False)); r=d.get('result') or d; return r.get('ocr_text') or r.get('text') or r.get('content') or '',time.time()-t0
        if 'fail' in st or 'error' in st: break
    raise RuntimeError('no result')
def lev(a,b):
    p=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        c=[i]
        for j,y in enumerate(b,1): c.append(min(p[j]+1,c[j-1]+1,p[j-1]+(x!=y)))
        p=c
    return p[-1]
def parts(t):
    t=unicodedata.normalize('NFC',t)
    return {'bangla':''.join(re.findall(r'[\u0980-\u09FF]',t)),'arabic_letters':''.join(re.findall(r'[\u0621-\u064A\u0671]',t)),'harakat':''.join(re.findall(r'[\u064B-\u0652\u0670]',t))}
truth='\n'.join(a+'\n'+b for a,b in zip(AR,BN))+'\n'+'\n'.join(' '.join(r) for r in TB)
T=parts(truth); out=[]
for run in (1,):
    for label,f,n in [('typed PDF direct','typed.pdf','page-1.pdf'),('image-only PDF direct','scan.pdf','page-1.pdf'),('JPG (app now)','page.jpg','page-1.jpg')]:
        try:
            x,sec=ocr(f,n); P=parts(x)
            e={k:round(100*lev(T[k],P[k])/len(T[k]),1) for k in T}
            out.append({'run':run,'way':label,'sec':round(sec,1),'kb':len(open(f,'rb').read())//1024,'err%':e,'text':x})
        except Exception as ex: out.append({'run':run,'way':label,'fail':str(ex)[:200]})
json.dump(out,open('tools/ocrtest/result.json','w'),ensure_ascii=False,indent=1)
