"""Guided local maintenance for the stock Docker Compose installation."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys

BASE = Path('compose.install.yaml')
ACTIVE = Path('compose.active.json')
PREVIOUS = Path('compose.previous.json')


def docker(*args):
    return subprocess.check_output(['docker', *args], text=True).strip()


def compose(*args):
    extra = ['-f', str(ACTIVE)] if ACTIVE.exists() else []
    return docker('compose', '-f', str(BASE), *extra, *args)


def manifest(image, volume):
    if not re.fullmatch(r'home-ops-local:[a-f0-9]{16}', image) or not re.fullmatch(r'[\w][\w.-]+', volume):
        raise ValueError('Invalid local restore point.')
    return {'services':{'dashboard':{'image':image,'pull_policy':'never'}},
            'volumes':{'profile':{'external':True,'name':volume}}}


def write(path, data):
    tmp = path.with_suffix('.tmp-' + secrets.token_hex(6))
    with tmp.open('x') as file:
        json.dump(data, file)
        file.flush()
        os.fsync(file.fileno())
    tmp.replace(path)


def current():
    container = compose('ps', '-q', 'dashboard')
    if not re.fullmatch('[a-f0-9]{12,64}', container):
        raise ValueError('Start the existing dashboard first.')
    mounts = json.loads(docker('inspect', '-f', '{{json .Mounts}}', container))
    if len(mounts)!=1 or mounts[0]['Type']!='volume' or mounts[0]['Destination']!='/data':
        raise ValueError('Only the stock single-volume installation is supported.')
    image = docker('inspect', '-f', '{{.Image}}', container)
    return image, mounts[0]['Name']


def clone(source, image):
    docker('volume', 'inspect', '-f', '{{.Name}}', source)
    volume = 'home-ops-copy-' + secrets.token_hex(8)
    docker('volume', 'create', volume)
    docker('run', '--rm', '--network=none', '--read-only', '--user=0',
           '--mount', 'type=volume,source='+source+',target=/original,readonly',
           '--mount', 'type=volume,source='+volume+',target=/copy',
           '--entrypoint', 'cp', image, '-a', '/original/.', '/copy/')
    return volume


def start():
    compose('up','-d','--wait','--wait-timeout','100','dashboard')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['install','backup','upgrade','rollback','start'])
    parser.add_argument('--yes',action='store_true',help='Skip the confirmation prompt')
    args = parser.parse_args()
    if not BASE.is_file():
        raise ValueError('Run from the directory containing compose.install.yaml.')
    if args.action == 'start':
        return start()
    if args.action == 'install':
        if ACTIVE.exists() or compose('ps','-aq','dashboard') or docker('volume','ls','-q','--filter','name=^home-ops-profile$'):
            raise ValueError('Installation exists. Use start or upgrade.')
        start()
        print('Open the dashboard and run the setup command shown there in this terminal.')
        return
    image, volume = current()
    print('Active profile:',volume)
    if args.action=='rollback':
        backup = json.loads(PREVIOUS.read_text())
        target = backup['services']['dashboard']['image']
        source = backup['volumes']['profile']['name']
        if backup != manifest(target,source):
            raise ValueError('Invalid restore point.')
        docker('image','inspect','-f','{{.Id}}',target)
        docker('volume','inspect','-f','{{.Name}}',source)
        print('Restore from:',source)
    elif args.action=='upgrade':
        target = docker('compose','-f',str(BASE),'config','--images')
        if not re.fullmatch(r'(ghcr\.io/afshinsb/)?home-ops:\d+\.\d+\.\d+',target):
            raise ValueError('Use a versioned HOME OPS image.')
        print('Upgrade to:',target)
        if target.startswith('ghcr.io/'):
            docker('pull',target)
        target = docker('image','inspect','-f','{{.Id}}',target)
        source = volume
    print('This briefly stops the dashboard and ends active sessions. Keep old volumes and images.')
    if not args.yes and input('Continue? [y/N] ').strip().lower()!='y':
        return
    if current() != (image,volume):
        raise ValueError('Installation changed. Run again.')
    tag = 'home-ops-local:'+secrets.token_hex(8)
    docker('tag',image,tag)
    old = manifest(tag,volume)
    compose('stop','dashboard')
    try:
        if args.action=='backup':
            snapshot = manifest(tag,clone(volume,image))
            start()
        else:
            next_tag = 'home-ops-local:'+secrets.token_hex(8)
            docker('tag',target,next_tag)
            new = manifest(next_tag,clone(source,image))
            write(ACTIVE,new)
            start()
            snapshot = old
        write(PREVIOUS,snapshot)
    except (Exception, KeyboardInterrupt):
        print('Restoring the original installation.',file=sys.stderr)
        write(ACTIVE,old)
        start()
        raise
    print('Restore point:',snapshot['volumes']['profile']['name'])
    print('Use python manage.py start for subsequent starts or python manage.py rollback to revert.')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
