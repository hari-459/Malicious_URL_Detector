from scapy.all import *

packets = []

# Normal traffic
for i in range(10):
    packets.append(IP(src="192.168.1.1", dst="8.8.8.8") /
                   TCP(dport=80) /
                   Raw(load=b"GET /index.html HTTP/1.1"))

# SQL Injection
packets.append(IP(src="10.0.0.5", dst="192.168.1.100") /
               TCP(dport=80) /
               Raw(load=b"GET /search?q=1' UNION SELECT * FROM users-- HTTP/1.1"))

# XSS
packets.append(IP(src="10.0.0.6", dst="192.168.1.100") /
               TCP(dport=80) /
               Raw(load=b"GET /page?name=<script>alert(document.cookie)</script> HTTP/1.1"))

# Command Injection
packets.append(IP(src="10.0.0.7", dst="192.168.1.100") /
               TCP(dport=80) /
               Raw(load=b"GET /ping?host=127.0.0.1;cat /etc/passwd HTTP/1.1"))

# C2 traffic
packets.append(IP(src="10.0.0.8", dst="192.168.1.100") /
               TCP(dport=4444) /
               Raw(load=b"meterpreter session established"))

# DDoS simulation
for i in range(60):
    packets.append(IP(src="172.16.0.1", dst="192.168.1.100") /
                   TCP(flags="S", dport=80))

wrpcap("test_attack.pcap", packets)
print("✅ test_attack.pcap created!")