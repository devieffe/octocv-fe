"""Private Neon S3 storage for generated CVs."""
import logging
import mimetypes
import os

import boto3
from botocore.config import Config

logger = logging.getLogger(__name__)


def neon_storage_configured():
    return all(os.getenv(name) for name in ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_ENDPOINT_URL_S3', 'AWS_REGION'))


def storage_client():
    return boto3.client('s3', endpoint_url=os.environ['AWS_ENDPOINT_URL_S3'],
                        region_name=os.environ['AWS_REGION'],
                        aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
                        aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'],
                        config=Config(signature_version='s3v4', s3={'addressing_style': 'path'}))


def upload_cv_to_neon(file_path, object_path):
    if not neon_storage_configured():
        return None
    try:
        client = storage_client()
        bucket = os.getenv('NEON_STORAGE_BUCKET', 'uploads')
        content_type = mimetypes.guess_type(file_path)[0] or 'application/octet-stream'
        client.upload_file(file_path, bucket, object_path, ExtraArgs={
            'ContentType': content_type,
        })
        return client.generate_presigned_url('get_object', Params={'Bucket': bucket, 'Key': object_path},
                                             ExpiresIn=int(os.getenv('NEON_STORAGE_URL_TTL', '604800')))
    except Exception:
        logger.exception('Neon CV storage failed; trying the configured fallback.')
        return None
