from pathlib import Path
import base64,re,sys
here=Path(__file__).resolve().parent.parent
src=here/'htapp'
out=here
def txt(f):return (src/f).read_text('utf8')
def embedded(f):return base64.b64encode((src/f).read_bytes()).decode('ascii')
def script(m):
 code=txt(m[1])
 assert '</script' not in code.lower(),m[1]
 return '<script>\n'+code+'\n</script>'
s=txt('index.html').replace('src="people.jpg"','src="data:image/jpeg;base64,'+embedded('people.jpg')+'"')
s=s.replace('"icon.svg"','"data:image/svg+xml;base64,'+embedded('icon.svg')+'"')
s=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+txt(m[1])+'</style>',s)
s=re.sub(r'<script src="([^"]+)"></script>',script,s)
prefix,sep,post=s.rpartition('</body>')
assert sep
s=prefix+"<script>window.roomBundle=new TextDecoder().decode(Uint8Array.from(atob('"+embedded('house.html')+"'),c=>c.charCodeAt(0)));</script>"+sep+post
dest=out/'装好谈-装修报价与谈判助手.html'
dest.write_bytes(s.encode('utf8'))
print('Built',dest.name,dest.stat().st_size)

