// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @notice Registre de preuves du prototype local MediChain.
/// @dev Toutes les valeurs sur la chaîne sont visibles. Ne transmettre aucun contenu médical.
contract MedicalRecord is Ownable2Step {
    struct VisitProof {
        bytes32 dataHash;
        address writer;
        uint64 recordedAt;
    }

    mapping(bytes32 => VisitProof) private proofs;
    mapping(address => bool) public authorizedWriters;

    error InvalidWriter();
    error UnauthorizedWriter(address caller);
    error InvalidVisitId();
    error InvalidDataHash();
    error VisitAlreadyExists(bytes32 visitId);
    error VisitNotFound(bytes32 visitId);

    event WriterAuthorized(address indexed writer);
    event WriterRevoked(address indexed writer);
    event VisitAdded(bytes32 indexed visitId, address indexed writer, bytes32 dataHash, uint64 recordedAt);

    constructor(address initialOwner, address initialWriter) Ownable(initialOwner) {
        _authorize(initialWriter);
    }

    function authorizeWriter(address writer) external onlyOwner {
        _authorize(writer);
    }

    function _authorize(address writer) private {
        if (writer == address(0)) revert InvalidWriter();
        if (!authorizedWriters[writer]) {
            authorizedWriters[writer] = true;
            emit WriterAuthorized(writer);
        }
    }

    function revokeWriter(address writer) external onlyOwner {
        if (writer == address(0)) revert InvalidWriter();
        if (authorizedWriters[writer]) {
            authorizedWriters[writer] = false;
            emit WriterRevoked(writer);
        }
    }

    /// @dev visitId = UUID (16 octets) complété à gauche par 16 octets nuls.
    function addVisit(bytes32 visitId, bytes32 dataHash) external {
        if (!authorizedWriters[msg.sender]) revert UnauthorizedWriter(msg.sender);
        if (visitId == bytes32(0)) revert InvalidVisitId();
        if (dataHash == bytes32(0)) revert InvalidDataHash();
        if (visitExists(visitId)) revert VisitAlreadyExists(visitId);
        uint64 recordedAt = uint64(block.timestamp);
        proofs[visitId] = VisitProof(dataHash, msg.sender, recordedAt);
        emit VisitAdded(visitId, msg.sender, dataHash, recordedAt);
    }

    function visitExists(bytes32 visitId) public view returns (bool) {
        return proofs[visitId].writer != address(0);
    }

    function getVisitProof(bytes32 visitId) public view returns (VisitProof memory) {
        if (!visitExists(visitId)) revert VisitNotFound(visitId);
        return proofs[visitId];
    }

    function getVisitHash(bytes32 visitId) public view returns (bytes32) {
        return getVisitProof(visitId).dataHash;
    }

    /// @notice Une preuve absente provoque VisitNotFound, une divergence retourne false.
    function verifyVisit(bytes32 visitId, bytes32 candidate) external view returns (bool) {
        return getVisitHash(visitId) == candidate;
    }
}
