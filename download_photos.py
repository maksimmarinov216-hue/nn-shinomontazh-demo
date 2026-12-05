"""Скачивает фото шиномонтажей в папку photos рядом со скриптом.
Запуск: python download_photos.py
"""
import os
import urllib.request

BASE = "https://avatars.mds.yandex.net/get-altay/"
PHOTOS = {
    "avers1": "10239151/2a00000191c4a6a3d22a3c94f533aeeba81f",
    "avers2": "933207/2a00000161a83a68d4afaf6c45322691a175",
    "avers3": "14014133/2a00000193206c00cd2ac1ad0edd3e5a9de6",
    "trekshin1": "18184740/2a0000019a224883f53014b614c03fe33b82",
    "trekshin2": "10647561/2a0000018d6ac9dfd1092fb3f8983e7c6287",
    "trekshin3": "17843434/2a0000019a224d5fd128d4b54d863377edfd",
    "mastershin1": "14336229/2a000001978e54ce081cc2c0a936d73ed730",
    "mastershin2": "15650736/2a0000019b092f4427c9a0a064d0b74e7ca3",
    "mastershin3": "14917207/2a0000019b094ac3a15fbe2de73a53d572fb",
    "sovetsky1": "1371862/2a00000185f54f479db5d7ab80131078c5f1",
    "sovetsky2": "14297579/2a000001975e77d2bc167be4c8ec45279d19",
    "sovetsky3": "13611210/2a000001913609dcc73e94ed062fca38bfb7",
    "progress1": "19553098/2a0000019c9504add61f37a041c1a5ce5ae3",
    "progress2": "19555618/2a0000019b644442045d8c09d3994e9cf24c",
    "progress3": "16431464/2a00000199a089bc2d6c2f789a90cf9c219e",
    "autsayd1": "4916794/2a00000190efe6c38a5b3492ba442daed850",
    "autsayd2": "15205167/2a000001962ec40e51db06da487a442435d6",
    "autsayd3": "9822373/2a000001913695e31d59232fbdfd9ae75161",
    "golubeva1": "5236391/2a0000017b93a3932059127a1a93278c898a",
    "golubeva2": "15389647/2a0000019a5a6f03d5806b787c6b60c81728",
    "golubeva3": "16323929/2a0000019a5a6f03bd58bc8c9851f9d480e5",
    "internatsionalnaya1": "1028115/2a0000018af8ae80031c5b79622ad1527303",
    "internatsionalnaya2": "14093322/2a0000019311e0cbc55f733344dc625139fe",
    "internatsionalnaya3": "11072941/2a0000018ab8cda9b93768b539f82393e631",
    "kozitskogo1": "14763246/2a000001941e441c7785180c1ea63867052b",
    "kozitskogo2": "5476645/2a0000017cf12dfc1981da0eccc76ac6d220",
    "kozitskogo3": "15389657/2a00000196fe4c40cdca33ece17852b65270",
    "nakhimova1": "16480550/2a0000019a93a905a2126325c294741e49b8",
    "nakhimova2": "14295867/2a00000196336da0953300a2c170328282a3",
    "nakhimova3": "14774583/2a0000019a5a7b5ae7a1950f9ae5a9d472f3",
    "komsomolskoe1": "10261179/2a0000018fce10bf66c30200cafb494f2d64",
    "komsomolskoe2": "13940652/2a000001954237f70fd71840970c094c6c5f",
    "komsomolskoe3": "11924971/2a0000019128738dd43670ab8ad00a3278c5",
    "usilova1": "5272526/2a00000181813a4421ddca5a0e0e82095795",
    "usilova2": "1532977/2a00000186557bfdcc936a98b43c839aaca6",
    "usilova3": "10705374/2a0000018acbabbcba7c38d5020a4a49b70f",
    "lesnaya1": "5527230/2a00000184399010a5abc2f5e885d44faafe",
    "lesnaya2": "18384802/2a0000019aee1624f3cbfbcde1aa029101e3",
    "lesnaya3": "14238289/2a000001945a50189a67302faf302ba5b156",
    "pioner1": "16915650/2a0000019c8fe258a4b7c60b192921f40b2c",
    "pioner2": "7742431/2a00000183713479112d4e85efb66839a6e2",
    "pioner3": "7659180/2a000001869d52c2c1adb5c5c4d78190c19e",
    "tereshkova1": "20781863/2a000001a1c17a0712e1fa5cbd320c8ff150",
    "tereshkova2": "20661430/2a000001a192db3a43d10db77b6071fc2b1a",
    "tereshkova3": "22329095/2a000001a1b7a7acba848fa18e21e51ebd3e",
    "elitavto1": "21048456/2a0000019fc608e4a20a221e557b9460ec59",
    "elitavto2": "20393000/2a0000019fc60298206d6ad3516f41137e3b",
    "elitavto3": "19392709/2a0000019fc6088e0379816e869144650217",
}

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "photos")
os.makedirs(out, exist_ok=True)
for name, path in PHOTOS.items():
    dest = os.path.join(out, name + ".webp")
    try:
        req = urllib.request.Request(BASE + path + "/XXXL", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r, open(dest, "wb") as f:
            f.write(r.read())
        print("OK  ", dest)
    except Exception as e:
        print("FAIL", name, e)
