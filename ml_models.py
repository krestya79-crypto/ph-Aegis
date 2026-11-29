"""
ph.Aegis - Machine Learning Module
==================================
Random Forest model for pharmaceutical data analysis and anomaly detection.

Features:
- Detects counterfeit/suspicious drug patterns
- Predicts stock shortages
- Identifies security anomalies
- Integrates with Gemma LLM for actionable insights
"""

import logging
import os
from datetime import datetime
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from joblib import dump, load
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler

logger = logging.getLogger(__name__)

# Keep trained artifacts together so the project root stays clean and presentable.
MODELS_DIR = "models"

# Model configuration
MODEL_CONFIG = {
    "n_estimators": 100,  # Number of trees
    "max_depth": 15,  # Maximum tree depth
    "min_samples_split": 5,  # Minimum samples required to split
    "min_samples_leaf": 2,  # Minimum samples required at leaf node
    "random_state": 42,
    "n_jobs": 1,  # Single-process execution is more reliable in constrained environments
}

MODEL_PATH = os.path.join(MODELS_DIR, "rf_model.joblib")
SCALER_PATH = os.path.join(MODELS_DIR, "rf_scaler.joblib")
ENCODER_PATH = os.path.join(MODELS_DIR, "rf_encoder.joblib")
PREPROCESSOR_STATE_PATH = os.path.join(MODELS_DIR, "rf_preprocessor.joblib")


class PharmaceuticalDataPreprocessor:
    """
    Handles data preprocessing for pharmaceutical datasets.
    - Handles missing values
    - Encodes categorical features
    - Scales numerical features
    """

    def __init__(self):
        """Initialize preprocessing tools."""
        self.scaler = StandardScaler()
        self.encoders: Dict[str, LabelEncoder] = {}
        self.feature_names: List[str] = []
        self.is_fitted = False

    def preprocess_drugs_data(self, drugs_db: Dict[str, Any]) -> Optional[pd.DataFrame]:
        """
        Convert drugs.json database into a feature matrix for ML.

        Features extracted:
        - interaction_count: Number of drug interactions
        - warning_severity: Extracted from warning text
        - max_dose_child_exists: Boolean for pediatric dosing
        - max_dose_adult_value: Numerical adult dose
        - has_contraindications: Boolean flag

        Args:
            drugs_db: Medication database from drugs.json

        Returns:
            DataFrame with engineered features or None if error
        """
        try:
            records = []
            for drug_name, drug_data in drugs_db.items():
                if not isinstance(drug_data, dict):
                    continue

                # Feature engineering
                interactions = drug_data.get("interactions", [])
                warning_text = drug_data.get("warning", "").lower()
                max_dose_adult = drug_data.get("max_dose_adult", "0")
                max_dose_child = drug_data.get("max_dose_child", "N/A")

                # Extract numerical dose value (simplified)
                adult_dose_value = self._extract_dose_value(max_dose_adult)

                # Severity flags based on warning keywords
                severity_flags = {
                    "high_risk": any(
                        kw in warning_text
                        for kw in ["high risk", "bleeding", "fatal", "contraindicated"]
                    ),
                    "requires_monitoring": any(
                        kw in warning_text for kw in ["monitor", "check", "regular", "inr"]
                    ),
                    "gastrointestinal_risk": any(
                        kw in warning_text
                        for kw in ["stomach", "gi", "nausea", "irritation"]
                    ),
                    "allergic_concern": any(
                        kw in warning_text
                        for kw in ["allergy", "reaction", "syndrome"]
                    ),
                }

                record = {
                    "drug_name": drug_name,
                    "interaction_count": len(interactions),
                    "interaction_severity": (
                        "high" if len(interactions) >= 3 else "medium"
                        if len(interactions) >= 1 else "low"
                    ),
                    "max_dose_adult": adult_dose_value,
                    "has_pediatric_dose": 1 if max_dose_child != "N/A" else 0,
                    "high_risk": int(severity_flags["high_risk"]),
                    "requires_monitoring": int(severity_flags["requires_monitoring"]),
                    "gastrointestinal_risk": int(severity_flags["gastrointestinal_risk"]),
                    "allergic_concern": int(severity_flags["allergic_concern"]),
                }
                records.append(record)

            df = pd.DataFrame(records)
            logger.info("Preprocessed %d drugs into feature matrix", len(df))
            return df

        except Exception as exc:
            logger.exception("Error preprocessing drugs data: %s", exc)
            return None

    def _extract_dose_value(self, dose_str: str) -> float:
        """Extract numerical value from dose string (e.g., '4000mg' -> 4000)."""
        try:
            import re
            match = re.search(r"(\d+)", str(dose_str))
            return float(match.group(1)) if match else 0.0
        except Exception:
            return 0.0

    def fit_transform(self, df: pd.DataFrame) -> Optional[np.ndarray]:
        """
        Fit preprocessor and transform data.

        Args:
            df: Input DataFrame

        Returns:
            Transformed numpy array or None
        """
        try:
            df_features = df.drop(columns=["drug_name"])

            # Encode categorical columns
            categorical_cols = [col for col in df_features.columns if df_features[col].dtype == "object"]
            for col in categorical_cols:
                le = LabelEncoder()
                df_features[col] = le.fit_transform(df_features[col])
                self.encoders[col] = le

            # Identify numerical columns for scaling
            numerical_cols = df_features.select_dtypes(include=[np.number]).columns.tolist()
            self.feature_names = df_features.columns.tolist()

            # Scale numerical features
            df_features[numerical_cols] = self.scaler.fit_transform(df_features[numerical_cols])

            self.is_fitted = True
            logger.info("Preprocessor fitted with %d features", len(self.feature_names))
            return df_features.values

        except Exception as exc:
            logger.exception("Error in fit_transform: %s", exc)
            return None

    def transform(self, df: pd.DataFrame) -> Optional[np.ndarray]:
        """
        Transform data using already fitted preprocessor.

        Args:
            df: Input DataFrame

        Returns:
            Transformed numpy array or None
        """
        if not self.is_fitted:
            logger.error("Preprocessor not fitted. Call fit_transform first.")
            return None

        try:
            df_features = df.drop(columns=["drug_name"], errors="ignore")

            # Apply stored encoders
            for col in self.encoders:
                if col in df_features.columns:
                    df_features[col] = self.encoders[col].transform(df_features[col])

            if self.feature_names:
                missing = [name for name in self.feature_names if name not in df_features.columns]
                if missing:
                    raise ValueError(f"Required model feature(s) missing: {', '.join(missing)}")
                df_features = df_features.reindex(columns=self.feature_names)

            # Scale numerical features
            numerical_cols = df_features.select_dtypes(include=[np.number]).columns.tolist()
            df_features[numerical_cols] = self.scaler.transform(df_features[numerical_cols])
            if not np.isfinite(df_features.to_numpy(dtype=float)).all():
                raise ValueError("Preprocessed model input contains non-finite values")
            return df_features.values

        except Exception as exc:
            logger.exception("Error in transform: %s", exc)
            return None


class PharmaceuticalRiskDetector:
    """
    Random Forest-based pharmaceutical anomaly and risk detector.
    
    Objectives:
    - Identify potential counterfeit patterns
    - Predict stock shortage risks
    - Detect security anomalies
    """

    def __init__(self):
        """Initialize Random Forest model."""
        self.model = RandomForestClassifier(**MODEL_CONFIG)
        self.preprocessor = PharmaceuticalDataPreprocessor()
        self.is_trained = False
        self.feature_importance: Dict[str, float] = {}

    def train(
        self,
        drugs_db: Dict[str, Any],
        create_synthetic_labels: bool = False,
        labels: Optional[List[int]] = None,
    ) -> Optional[Dict[str, Any]]:
        """
        Train the Random Forest model.

        Args:
            drugs_db: Medication database
            create_synthetic_labels: If True, generates synthetic risk labels for training

        Returns:
            Dictionary with training metrics or None
        """
        try:
            if create_synthetic_labels:
                logger.error("Refusing to train a risk model from synthetic clinical labels")
                return None
            if labels is None:
                logger.error("Validated target labels are required; no model was trained")
                return None
            # Preprocess data
            df = self.preprocessor.preprocess_drugs_data(drugs_db)
            if df is None or len(df) < 10:
                logger.error("Insufficient data for training")
                return None
            y = np.asarray(labels, dtype=int)
            if len(y) != len(df) or not np.isin(y, [0, 1]).all():
                logger.error("Training labels must match the dataset and contain only binary classes")
                return None

            positive_count = int(np.sum(y))
            negative_count = int(len(y) - positive_count)
            stratify_target = y if positive_count >= 2 and negative_count >= 2 else None

            if stratify_target is None:
                logger.warning(
                    "Training with non-stratified split because class counts are too small "
                    "(high-risk=%d, low-risk=%d).",
                    positive_count,
                    negative_count,
                )

            # Split before fitting imputation/scaling to prevent test-set leakage.
            df_train, df_test, y_train, y_test = train_test_split(
                df,
                y,
                test_size=0.2,
                random_state=42,
                stratify=stratify_target,
            )
            X_train = self.preprocessor.fit_transform(df_train)
            X_test = self.preprocessor.transform(df_test)
            if X_train is None or X_test is None:
                logger.error("Could not transform the training and test data")
                return None

            # Train model
            self.model.fit(X_train, y_train)
            self.is_trained = True

            # Generate predictions and metrics
            y_pred = self.model.predict(X_test)
            accuracy = accuracy_score(y_test, y_pred)
            f1 = f1_score(y_test, y_pred, average="weighted", zero_division=0)

            # Extract feature importance
            self.feature_importance = {
                name: float(importance)
                for name, importance in zip(
                    self.preprocessor.feature_names,
                    self.model.feature_importances_,
                )
            }

            metrics = {
                "accuracy": float(accuracy),
                "f1_score": float(f1),
                "precision_macro": float(precision_score(y_test, y_pred, average="macro", zero_division=0)),
                "recall_macro": float(recall_score(y_test, y_pred, average="macro", zero_division=0)),
                "confusion_matrix": confusion_matrix(y_test, y_pred, labels=[0, 1]).tolist(),
                "n_samples_train": len(X_train),
                "n_samples_test": len(X_test),
                "feature_importance": self.feature_importance,
                "classification_report": classification_report(y_test, y_pred, output_dict=True),
            }

            logger.info(
                "Model trained. Accuracy: %.3f, F1-Score: %.3f",
                accuracy,
                f1,
            )
            return metrics

        except Exception as exc:
            logger.exception("Error during training: %s", exc)
            return None

    def _generate_synthetic_labels(self, df: pd.DataFrame, X: np.ndarray) -> np.ndarray:
        """Legacy demo-label helper; never used by the application or training path."""
        del df, X
        raise RuntimeError("Synthetic risk labels are not suitable for clinical model training")

    def _generate_synthetic_labels(self, df: pd.DataFrame, X: np.ndarray) -> np.ndarray:
        """
        Generate synthetic risk labels for demonstration.

        High risk: 1 (drugs with high interaction count + high-risk warnings)
        Low risk: 0 (all others)

        Args:
            df: Feature DataFrame
            X: Transformed feature matrix

        Returns:
            Label array
        """
        labels = np.zeros(len(df), dtype=int)

        for idx in range(len(df)):
            # Risk criteria
            high_interaction = df.iloc[idx]["interaction_count"] >= 3
            high_risk_flag = df.iloc[idx]["high_risk"] == 1
            monitoring_required = df.iloc[idx]["requires_monitoring"] == 1

            # Assign risk label
            if (high_interaction and high_risk_flag) or (high_risk_flag and monitoring_required):
                labels[idx] = 1

        logger.info(
            "Generated synthetic labels: %d high-risk, %d low-risk",
            int(np.sum(labels)),
            int(len(labels) - np.sum(labels)),
        )
        return labels

    def predict_risk(self, drugs_db: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """
        Predict risk for all drugs in database.

        Args:
            drugs_db: Medication database

        Returns:
            Dictionary with predictions and probabilities
        """
        if not self.is_trained:
            logger.error("Model not trained. Train first.")
            return None

        try:
            df = self.preprocessor.preprocess_drugs_data(drugs_db)
            if df is None:
                return None

            X = self.preprocessor.transform(df)
            if X is None:
                return None

            # Predictions and probabilities
            y_pred = self.model.predict(X)
            y_proba = self.model.predict_proba(X)

            predictions = {
                "timestamp": datetime.now().isoformat(),
                "total_drugs": len(df),
                "high_risk_count": int(np.sum(y_pred)),
                "low_risk_count": int(len(y_pred) - np.sum(y_pred)),
                "predictions": [
                    {
                        "drug": df.iloc[i]["drug_name"],
                        "risk_level": "HIGH" if y_pred[i] == 1 else "LOW",
                        "risk_probability": float(y_proba[i][1]),
                        "confidence": float(np.max(y_proba[i])),
                    }
                    for i in range(len(df))
                ],
            }

            logger.info("Generated predictions for %d drugs", len(df))
            return predictions

        except Exception as exc:
            logger.exception("Error during prediction: %s", exc)
            return None

    def get_top_risk_drugs(self, drugs_db: Dict[str, Any], top_n: int = 5) -> List[Dict[str, Any]]:
        """
        Get drugs with highest risk scores.

        Args:
            drugs_db: Medication database
            top_n: Number of top risks to return

        Returns:
            List of high-risk drugs
        """
        predictions = self.predict_risk(drugs_db)
        if not predictions:
            return []

        # Sort by risk probability
        sorted_preds = sorted(
            predictions["predictions"],
            key=lambda x: x["risk_probability"],
            reverse=True,
        )

        return sorted_preds[:top_n]

    def save_model(self, model_path: str = MODEL_PATH) -> bool:
        """Save trained model to disk."""
        try:
            os.makedirs(MODELS_DIR, exist_ok=True)
            dump(self.model, model_path)
            dump(self.preprocessor.scaler, SCALER_PATH)
            dump(self.preprocessor.encoders, ENCODER_PATH)
            dump(
                {
                    "feature_names": self.preprocessor.feature_names,
                    "is_fitted": self.preprocessor.is_fitted,
                },
                PREPROCESSOR_STATE_PATH,
            )
            logger.info("Model saved to %s", model_path)
            return True
        except Exception as exc:
            logger.exception("Error saving model: %s", exc)
            return False

    def load_model(self, model_path: str = MODEL_PATH) -> bool:
        """Load trained model from disk."""
        try:
            if not os.path.exists(model_path):
                logger.warning("Model file not found: %s", model_path)
                return False

            self.model = load(model_path)
            self.preprocessor.scaler = load(SCALER_PATH)
            self.preprocessor.encoders = load(ENCODER_PATH)
            if os.path.exists(PREPROCESSOR_STATE_PATH):
                preprocessor_state = load(PREPROCESSOR_STATE_PATH)
                self.preprocessor.feature_names = preprocessor_state.get("feature_names", [])
                self.preprocessor.is_fitted = bool(preprocessor_state.get("is_fitted", True))
            else:
                self.preprocessor.is_fitted = True
            self.is_trained = True
            logger.info("Model loaded from %s", model_path)
            return True
        except Exception as exc:
            logger.exception("Error loading model: %s", exc)
            return False
