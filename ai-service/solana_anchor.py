"""
Client for the rayzo_auditlayer Anchor program (solana-program/programs/rayzo_auditlayer).

anchor_report(...)  -> calls submit_report, creating a new ReportAccount that stores the
                       SHA-256 report hash plus non-identifying scores. Returns the tx signature,
                       the new account address and the block time.
read_report(addr)   -> fetches a ReportAccount and decodes it, for verification.

Configuration (environment variables):
  SOLANA_RPC_URL      default https://api.devnet.solana.com
  SOLANA_PROGRAM_ID   default FcsZDye6x3AAWheYgvBrz7MKTzx637M4MiVugrykcAcb
  SOLANA_PRIVATE_KEY  the paying wallet: either the JSON array from ~/.config/solana/id.json
                      or a base58 secret key. If unset, anchoring is disabled.
"""
import base64
import hashlib
import json
import os
import struct
import time

import requests
from solders.hash import Hash
from solders.instruction import AccountMeta, Instruction
from solders.keypair import Keypair
from solders.message import Message
from solders.pubkey import Pubkey
from solders.system_program import ID as SYSTEM_PROGRAM_ID
from solders.transaction import Transaction

RPC_URL = os.getenv("SOLANA_RPC_URL", "https://api.devnet.solana.com")
PROGRAM_ID = Pubkey.from_string(
    os.getenv("SOLANA_PROGRAM_ID", "FcsZDye6x3AAWheYgvBrz7MKTzx637M4MiVugrykcAcb"))
NETWORK_NAME = os.getenv("SOLANA_NETWORK_NAME", "Solana Devnet")

_DISCRIMINATOR = hashlib.sha256(b"global:submit_report").digest()[:8]


def _load_payer():
    raw = os.getenv("SOLANA_PRIVATE_KEY", "").strip()
    if not raw:
        return None
    if raw.startswith("["):
        return Keypair.from_bytes(bytes(json.loads(raw)))
    return Keypair.from_base58_string(raw)


PAYER = _load_payer()


def is_enabled():
    return PAYER is not None


def _rpc(method, params):
    r = requests.post(RPC_URL, json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params},
                      timeout=30)
    r.raise_for_status()
    body = r.json()
    if "error" in body:
        raise RuntimeError(f"Solana RPC {method} failed: {body['error']}")
    return body["result"]


def _borsh_string(s):
    b = s.encode("utf-8")
    return struct.pack("<I", len(b)) + b


def _encode_args(max_probability, confidence_score, confidence_level, priority, triage_score,
                 report_hash):
    return (
        _DISCRIMINATOR
        + struct.pack("<f", float(max_probability))
        + struct.pack("<f", float(confidence_score))
        + _borsh_string(confidence_level)
        + _borsh_string(priority)
        + struct.pack("<B", int(triage_score))
        + _borsh_string(report_hash)
    )


def anchor_report(report_hash, max_probability, confidence_score, confidence_level, priority,
                  triage_score):
    """triage_score here is the u8 the program stores (0-255)."""
    if PAYER is None:
        raise RuntimeError("SOLANA_PRIVATE_KEY is not configured")

    report_account = Keypair()
    ix = Instruction(
        program_id=PROGRAM_ID,
        data=_encode_args(max_probability, confidence_score, confidence_level, priority,
                          triage_score, report_hash),
        accounts=[
            AccountMeta(report_account.pubkey(), is_signer=True, is_writable=True),
            AccountMeta(PAYER.pubkey(), is_signer=True, is_writable=True),
            AccountMeta(SYSTEM_PROGRAM_ID, is_signer=False, is_writable=False),
        ],
    )
    blockhash = _rpc("getLatestBlockhash", [{"commitment": "confirmed"}])["value"]["blockhash"]
    msg = Message.new_with_blockhash([ix], PAYER.pubkey(), Hash.from_string(blockhash))
    tx = Transaction([PAYER, report_account], msg, Hash.from_string(blockhash))

    encoded = base64.b64encode(bytes(tx)).decode()
    signature = _rpc("sendTransaction", [encoded, {"encoding": "base64",
                                                   "preflightCommitment": "confirmed"}])

    # wait for confirmation (devnet usually < 2 s)
    deadline = time.time() + 45
    while time.time() < deadline:
        status = _rpc("getSignatureStatuses", [[signature]])["value"][0]
        if status and status.get("err"):
            raise RuntimeError(f"Transaction failed: {status['err']}")
        if status and status.get("confirmationStatus") in ("confirmed", "finalized"):
            break
        time.sleep(0.8)
    else:
        raise RuntimeError("Timed out waiting for transaction confirmation")

    block_time = None
    try:
        slot = status.get("slot")
        if slot:
            block_time = _rpc("getBlockTime", [slot])
    except Exception:  # noqa: BLE001
        pass

    return {
        "transaction_hash": signature,
        "report_account": str(report_account.pubkey()),
        "network": NETWORK_NAME,
        "block_timestamp": block_time or int(time.time()),
    }


def _read_string(data, offset):
    (n,) = struct.unpack_from("<I", data, offset)
    offset += 4
    return data[offset:offset + n].decode("utf-8"), offset + n


def read_report(report_account):
    info = _rpc("getAccountInfo", [report_account, {"encoding": "base64",
                                                     "commitment": "confirmed"}])["value"]
    if info is None:
        return None
    if info["owner"] != str(PROGRAM_ID):
        raise RuntimeError("Account is not owned by the RAYZO audit program")
    data = base64.b64decode(info["data"][0])
    o = 8  # skip account discriminator
    max_probability, confidence_score = struct.unpack_from("<ff", data, o)
    o += 8
    confidence_level, o = _read_string(data, o)
    priority, o = _read_string(data, o)
    (triage_score,) = struct.unpack_from("<B", data, o)
    o += 1
    report_hash, o = _read_string(data, o)
    authority = str(Pubkey.from_bytes(data[o:o + 32]))
    return {
        "max_probability": round(max_probability, 4),
        "confidence_score": round(confidence_score, 4),
        "confidence_level": confidence_level,
        "priority": priority,
        "triage_score": triage_score,
        "report_hash": report_hash,
        "authority": authority,
    }
