# Input Files

Place your input structure files here before running the pipeline.

## Required

| File | Description |
|------|-------------|
| `protein.pdb` | Cleaned, protonated protein structure |
| `ligand.mol2` | Ligand file (mol2 / sdf / pdb / pdbqt) |

## Protein Preparation Checklist

Before placing `protein.pdb` here, ensure:

1. **Remove non-essential HETATMs** — waters, crystal contacts, buffer molecules  
   (keep cofactors if they are part of the active site)

2. **Assign protonation states** at your target pH  
   - [H++ server](http://biophysics.cs.vt.edu/H++/)  
   - [PROPKA](https://github.com/jensengroup/propka)  
   - [PDB2PQR](https://www.poissonboltzmann.org/)

3. **Repair missing residues/loops**  
   - [Modeller](https://salilab.org/modeller/)  
   - [Swiss-Model](https://swissmodel.expasy.org/)  
   - [RoseTTAFold](https://robetta.bakerlab.org/)

4. **Clean with PDB4AMBER** (recommended):
   ```bash
   pdb4amber -i protein_raw.pdb -o protein.pdb --nohyd --dry
   ```

## Ligand Preparation

The ligand should have:
- Correct 3D coordinates (not 2D)
- Correct connectivity / bond orders
- Correct stereochemistry

Convert with OpenBabel if needed:
```bash
# SDF → MOL2 with 3D generation
obabel ligand.sdf -O ligand.mol2 -h --gen3D

# From SMILES
obabel -:"CCO" -O ligand.mol2 -h --gen3D --title LIG
```

Determine net charge (e.g. with RDKit):
```python
from rdkit import Chem
from rdkit.Chem import AllChem
mol = Chem.MolFromMolFile("ligand.mol2")
charge = Chem.GetFormalCharge(mol)
print(f"Net charge: {charge}")
```

Then update `config/config.yaml`:
```yaml
ligand_parametrization:
  net_charge: 0   # ← set your ligand's net charge
```
