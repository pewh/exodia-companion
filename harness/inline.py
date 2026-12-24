import base64,pathlib
h=pathlib.Path(__file__).parent; s=(h/"index.html").read_text()
a="data:audio/mpeg;base64,"+base64.b64encode((h/"../fixtures/vault/90-Attachments/tts/sample.mp3").read_bytes()).decode()
js=(h/"bundle.js").read_text().replace("</script","<\\/script")
s=s.replace('<link rel="stylesheet" href="../styles.css">',"<style>"+(h/"../styles.css").read_text()+"</style>")
s=s.replace('<script src="bundle.js"></script>',"<script>window.AUDIO='"+a+"'</script><script>"+js+"</script>")
(h/"page.html").write_text(s)
