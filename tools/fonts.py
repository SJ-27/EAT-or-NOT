import os, re, sys, urllib.request, hashlib
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'lib', 'fonts')
gdir = os.path.join(out, 'g')
os.makedirs(gdir, exist_ok=True)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=30).read()
css_all = []
urls = [l.strip() for l in open(os.path.join(root, 'tools', 'google-fonts.txt'), encoding='utf8') if l.strip()]
n = 0
for u in urls:
    css = get(u).decode('utf8')
    def rep(m):
        global n
        src = m.group(1)
        name = hashlib.sha1(src.encode()).hexdigest()[:16] + os.path.splitext(src.split('?')[0])[1]
        p = os.path.join(gdir, name)
        if not os.path.exists(p):
            open(p, 'wb').write(get(src))
            n += 1
        return 'url(g/' + name + ')'
    css_all.append(re.sub(r'url\((https://[^)]+)\)', rep, css))
    print('ok', u.split('family=')[1][:40])
open(os.path.join(out, 'gfonts.css'), 'w', encoding='utf8').write('\n'.join(css_all))
print('fonts downloaded:', n)
