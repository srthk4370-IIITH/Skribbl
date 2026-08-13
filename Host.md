# Host it on the local network

No cloud, no domain, no TLS, no bill. One laptop runs both processes and
everybody in the room opens its IP address. This is the lowest-latency way to
run Scrawl that exists, because packets never leave the building — which
matters here more than in a word game, since the drawer streams strokes about
twenty-five times a second.

It is also the fallback when the venue's internet is bad but its wifi is fine.

Written for Windows and PowerShell, since that is what the host laptop runs.
Everything below was tested on this machine, on the IIIT network; the parts
that could not be tested from one laptop are marked as such.

---

## 0. What you are actually setting up

Two processes on one laptop:

| Process  | Port | What it is                                   |
| -------- | ---- | -------------------------------------------- |
| backend  | 3000 | rooms, scores, the word, the socket           |
| frontend | 5173 | serves the page everybody opens               |

Both already listen on **all network interfaces**, not just localhost — this
was checked, they bind `::` (dual-stack), so no code change is needed to make
them reachable from a phone.

The one thing that is not automatic: **the frontend bakes the backend's
address into the page at startup.** If you skip that step the page loads on
everybody's phone and then talks to *their own* phone's localhost, which is
nothing. Symptoms: the landing page looks perfect and every button does
nothing.

---

## 1. Find the laptop's address on the wifi

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object IPAddress, InterfaceAlias
```

**Read the InterfaceAlias, not just the first number.** A dev laptop has
several addresses and most of them are useless here:

| What you see                     | Use it? |
| -------------------------------- | ------- |
| `Wi-Fi` — e.g. `10.2.143.81`      | **yes** |
| `vEthernet (WSL …)` — `172.25.x`  | no — that is WSL's private network, phones cannot reach it |
| `169.254.x.x`                     | no — that is an adapter with no connection at all |
| `Ethernet`, `OpenVPN …`, `Bluetooth …` | no, unless you are genuinely plugged into that |

Picking the WSL address is the single most common way this goes wrong, because
it looks like a perfectly normal LAN IP.

From here on, `10.2.143.81` stands for whatever your `Wi-Fi` address is.

---

## 2. Let the laptop accept incoming connections

Windows Firewall blocks inbound connections by default, and campus wifi is
classified **Public**, which is its strictest profile. Confirmed on this
machine:

```
InterfaceAlias  NetworkCategory
Wi-Fi           Public
```

So an explicit rule is required. Run PowerShell **as Administrator**, once:

```powershell
New-NetFirewallRule -DisplayName "Scrawl backend"  -Direction Inbound `
  -Protocol TCP -LocalPort 3000 -Action Allow -Profile Public,Private
New-NetFirewallRule -DisplayName "Scrawl frontend" -Direction Inbound `
  -Protocol TCP -LocalPort 5173 -Action Allow -Profile Public,Private
```

If Windows has ever popped up "Allow bun.exe to communicate on this network?"
and you clicked allow, you may already have a rule. Check:

```powershell
Get-NetFirewallApplicationFilter |
  Where-Object { $_.Program -like '*bun*' } |
  Get-NetFirewallRule | Select-Object DisplayName, Direction, Action, Profile
```

Port rules are better than app rules anyway — they survive a Bun upgrade
moving the binary.

Tidy up afterwards if you like:

```powershell
Remove-NetFirewallRule -DisplayName "Scrawl backend","Scrawl frontend"
```

---

## 3. Start the backend

New PowerShell window, and leave it open:

```powershell
cd "C:\Users\hp\Desktop\Personal Projects\Decore\Skribbl\backend"
bun index.ts
```

You want:

```
scrawl backend -> http://localhost:3000
```

It says localhost, but it is listening on every interface. Prove it from the
laptop:

```powershell
curl.exe http://10.2.143.81:3000/health
# {"ok":true}
```

Optional, and worth it if the link leaves the room:

```powershell
$env:ADMIN_PASSWORD    = "something-not-DesignFromCore"
$env:JWT_PLAYER_SECRET = "mash the keyboard"
$env:JWT_ADMIN_SECRET  = "mash it differently"
```

Set those **before** `bun index.ts`, in the same window. On a closed LAN for
one evening the defaults are survivable; the host password is the only one
anybody could actually use against you.

---

## 4. Start the frontend, pointed at the backend

Second PowerShell window. **Both lines, in this order, same window:**

```powershell
cd "C:\Users\hp\Desktop\Personal Projects\Decore\Skribbl\frontend"
$env:BUN_PUBLIC_API_URL = "http://10.2.143.81:3000"
$env:NODE_ENV = "production"
bun src/index.ts
```

`NODE_ENV=production` turns off hot-reload. You do not want the page reloading
under twenty people because a file got touched.

### Check the address really got baked in

This is the step that decides whether the evening works, so verify it rather
than hope:

```powershell
$ip = "10.2.143.81"
$html = (curl.exe -s "http://${ip}:5173/") -join "`n"
$js = [regex]::Match($html, 'src="([^"]*\.js)"').Groups[1].Value
[bool]((curl.exe -s "http://${ip}:5173$js") | Select-String -SimpleMatch $ip)
```

`True` means the page is pointed at your backend. `False` means it is pointed
at localhost and nobody's phone will work — go back and set
`BUN_PUBLIC_API_URL` before starting the process.

(Verified on this machine: the LAN address appears in the served bundle and
`localhost:3000` does not appear at all.)

---

## 5. Test from an actual phone, not the laptop

**A `curl` from the host laptop proves almost nothing.** Traffic to your own
address never crosses the firewall, so it succeeds even when every other
device is blocked. The only real test needs a second device.

On a phone, on the same wifi, open:

```
http://10.2.143.81:5173
```

1. Landing page loads → frontend reachable, firewall rule works.
2. Join with a name → **backend** reachable, the baked URL is right.
3. Landing page loads but joining fails or spins → the API URL is wrong or
   port 3000 is closed while 5173 is open.
4. Nothing loads at all → firewall, wrong IP, or client isolation (§6).

Then do one full round before the room fills up. **This needs three phones**,
not two: a round will not start under three players, since one drawer and two
guessers is the smallest room where the result says anything about the drawing.
The host does not count towards it. Host a room, get all three in, put one in
the queue, start a round, draw on that one and guess on another.

Reaching the network is a one-phone test (above). Playing a round is a
three-phone test. Do not discover the difference at 9pm.

---

## 6. On IIIT wifi specifically

Measured on this laptop while connected to the campus network:

- The connection-specific DNS suffix is `iiit.ac.in` and the address is
  **`10.2.143.81/20`**, gateway `10.2.128.1`. A `/20` means one flat subnet
  from `10.2.128.1` to `10.2.143.254` — roughly four thousand addresses.
- Devices spread across that whole range appear in this laptop's neighbour
  table (`10.2.128.9`, `10.2.131.135`, `10.2.135.62`, `10.2.143.3`, and more),
  one of them in `Reachable` state. Peers on *different access points* landing
  in the same subnet and resolving at layer 2 means **there is no strict
  client isolation between wireless clients** on this segment. That is the
  thing that would otherwise make LAN hosting impossible, and it appears not
  to be in the way.
- The gateway answers ping.

**What that does not prove.** Neighbour discovery working is not the same as
TCP port 3000 being reachable from a given phone. A campus firewall policy, a
different VLAN on a different building's APs, or the wifi's guest network
could still block it, and none of that can be tested from one laptop. So:

> Do the three-phone test in §5 **in the actual room, on the actual wifi, an
> hour before people arrive** — not at home, and not on a different floor.

**The IP will change.** The address is DHCP-assigned. Reconnect to the wifi,
move between buildings, or come back tomorrow and you will very likely have a
different address — at which point the baked-in URL is stale and everything
breaks. So:

- Look the IP up again (§1) **every time** you start the evening.
- Do not sleep or reconnect the host laptop once people are playing.
- If you have to reconnect, re-check the IP and restart the frontend (§4). The
  backend does not need restarting, and restarting it would destroy every live
  room.

**If campus wifi does block it**, the fallback that always works: turn on a
phone's hotspot, connect the host laptop *and* the players to that instead.
Your own hotspot never has client isolation. The IP will be something like
`192.168.43.x`; everything else in this document is unchanged. Twenty people
on one hotspot is fine — the traffic is tiny and it never touches mobile data,
since everything stays inside the hotspot.

---

## 7. Two things that behave differently over plain HTTP

**The room-code copy button does not copy.** Browsers only expose
`navigator.clipboard` in a "secure context" — HTTPS, or localhost. Over
`http://10.2.143.81:5173` it is simply absent. The button still shows its tick,
because the code does `navigator.clipboard?.writeText(...)` and then flips the
tick regardless, so it looks like it worked and nothing lands on the
clipboard. **Read the six-character code out to the room, or put it on a
screen.** Do not rely on the button.

**Everything else is fine.** The only secure-context API in the whole frontend
is that one clipboard call — checked. Guess-checking uses `bcryptjs`, which is
plain JavaScript and works identically over HTTP, so the word still never
leaves the server in readable form even on a LAN.

---

## 8. Running the night

Same rules as any other way of hosting this, because they come from the server,
not the network:

1. **Everything lives in the backend's memory.** Restarting it destroys every
   room, score and drawing. Do not touch that window.
2. **Never run two backends.** Two processes are two different worlds and half
   your players vanish into the wrong one.
3. **The host tab stays open and the laptop stays awake.** A room dies the
   moment it has no host *and* no connected player. Mains power, sleep off:
   ```powershell
   powercfg /change standby-timeout-ac 0
   powercfg /change monitor-timeout-ac 0
   ```
4. **Three players minimum, twenty maximum, both enforced.** Under three the
   Start button will not fire. The twenty-first joiner is refused by both the
   join call and the socket; run a second room if you need more. The host
   counts towards neither.
5. **Latecomers cannot join mid-round.** End the round, let them in, start the
   next one.
6. **A drawer who disconnects voids the round** after five seconds. Say it out
   loud once and nobody panics when it happens.
7. Names are held until the room dies. Someone reusing an old name after
   clearing their browser gets "Username already taken" — have them pick
   another rather than debugging it.

## 9. Stopping

Ctrl-C in both windows, or:

```powershell
Get-Process bun | Stop-Process -Force
```

Nothing is persisted anywhere, so there is nothing to clean up but the
firewall rules (§2).
